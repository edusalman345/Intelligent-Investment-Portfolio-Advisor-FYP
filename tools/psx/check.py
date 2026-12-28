"""Start a fresh private test cluster. No existing database URL or PG settings are used."""
import argparse
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import uuid

import psycopg
from psycopg import sql

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent


def run(*args, **kwargs):
    subprocess.run(args, check=True, cwd=ROOT, **kwargs)


def exercise(port, token, args):
    name = f"psx_{token}_test"
    admin = dict(host="127.0.0.1", port=port, user="c1_owner",
                 password=os.environ["PSX_TEST_OWNER"], autocommit=True)
    with psycopg.connect(dbname="postgres", **admin) as c:
        if c.execute("SHOW cluster_name").fetchone()[0] != "c1_" + token:
            raise SystemExit("Unexpected PostgreSQL cluster")
        for role in ("app", "reader", "reviewer", "importer"):
            password = secrets.token_hex(24)
            os.environ["PSX_TEST_" + role.upper()] = password
            c.execute(sql.SQL("CREATE ROLE {} NOLOGIN").format(sql.Identifier("psx_" + role)))
            c.execute(sql.SQL("CREATE ROLE {} LOGIN NOINHERIT PASSWORD {} IN ROLE {}").format(
                sql.Identifier("c1_" + role), sql.Literal(password), sql.Identifier("psx_" + role)))
        database = sql.Identifier(name)
        migration_password = secrets.token_hex(24)
        c.execute("CREATE ROLE psx_custodian NOLOGIN")
        c.execute(sql.SQL("CREATE ROLE c1_migrator LOGIN PASSWORD {}").format(
            sql.Literal(migration_password)))
        c.execute(sql.SQL("CREATE DATABASE {} OWNER psx_custodian").format(database))
        c.execute(sql.SQL("REVOKE ALL ON DATABASE {} FROM PUBLIC").format(database))
        c.execute(sql.SQL("GRANT CREATE, CONNECT ON DATABASE {} TO c1_migrator").format(database))
        c.execute(sql.SQL("GRANT CONNECT ON DATABASE {} TO c1_app,c1_reader,c1_importer,c1_reviewer")
                  .format(database))
        c.execute(sql.SQL("GRANT TEMP ON DATABASE {} TO psx_importer").format(database))
        if args.app:
            c.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name.replace("psx_", "app_"))))
    url = f"postgresql://c1_owner@127.0.0.1:{port}/{name}"
    with psycopg.connect(dbname=name, **admin) as c:
        c.execute("GRANT CREATE ON SCHEMA public TO c1_migrator")
    env = {k: v for k, v in os.environ.items() if not k.startswith("PSX_TEST_")}
    env.update(NODE_ENV="test", DATABASE_URL=url.replace("c1_owner@", "c1_migrator@"),
               PGPASSWORD=migration_password)
    for _ in range(2):
        run("node", "--import", "tsx", "services/api/src/db/migrate.ts", env=env)
    with psycopg.connect(dbname=name, **admin) as c:
        c.execute("ALTER ROLE c1_migrator NOLOGIN PASSWORD NULL")
        c.execute(sql.SQL("REVOKE ALL ON DATABASE {} FROM c1_migrator").format(database))
        c.execute("REVOKE CREATE ON SCHEMA public FROM c1_migrator")
        c.execute((HERE / "grants.sql").read_text(encoding="utf8"))
        c.execute("GRANT SELECT ON ALL TABLES IN SCHEMA public TO psx_app")
        c.execute("GRANT INSERT, UPDATE ON assets,data_sources,market_price_bars,market_quotes TO psx_app")
        c.execute("GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO psx_app")
    if args.app:
        env.pop("DATABASE_URL")
        env["PGPASSWORD"] = admin["password"]
        env["TEST_DATABASE_URL"] = url.replace("/psx_", "/app_")
        run(shutil.which("npm.cmd" if os.name == "nt" else "npm"), "run", "test:db", env=env)
    if args.archive_browser:
        from demo import cli, review
        release = cli("import", "--revision", 1)["release"]
        review(release, discover=True)
        cli("promote", "--target", release)
        cli("activate", "--target", release)
        with psycopg.connect(dbname="postgres", **admin) as c:
            c.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name.replace("psx_", "browser_"))))
        env.pop("TEST_DATABASE_URL", None)
        env.update(DATABASE_URL=url.replace("/psx_", "/browser_"), PGPASSWORD=admin["password"],
                   PSX_READER_DATABASE=name, PSX_READER_ACCOUNT=str(uuid.uuid4()),
                   PSX_READER_PORT=str(port), PSX_READER_PASSWORD=os.environ["PSX_TEST_READER"])
        run(shutil.which("npm.cmd" if os.name == "nt" else "npm"), "run", "test:e2e", "--",
            "psx-archive.spec.ts", env=env)
    elif args.scale:
        run(sys.executable, "-u", HERE / "scale.py")
    elif args.demo:
        run(sys.executable, HERE / "demo.py")
    else:
        run(sys.executable, "-m", "unittest", "discover", "-v", "-s", HERE)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--app", action="store_true", help="Also run existing integration suite in a separate DB")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--scale", action="store_true", help="Validate the full synthetic release")
    modes.add_argument("--archive-browser", action="store_true", help="Test the synthetic archive in Chrome")
    modes.add_argument("--demo", action="store_true", help="Run the synthetic lifecycle example")
    args = parser.parse_args()
    if not subprocess.check_output(["node", "-v"]).startswith(b"v24."):
        raise SystemExit("Use Node 24")
    for key in list(os.environ):
        if key.startswith(("PG", "PSX_TEST_")) or key in ("DATABASE_URL", "TEST_DATABASE_URL"):
            del os.environ[key]
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    if port < 10240:
        raise SystemExit("Unexpected ephemeral port")
    token = uuid.uuid4().hex
    password = secrets.token_hex(24)
    os.environ.update(PSX_TEST_OWNER=password, PSX_TEST_TOKEN=token, PSX_TEST_PORT=str(port))
    # Never remove files from a server still starting or flushing its final
    # checkpoint. Leave this private directory for inspection on pg_ctl failure.
    cluster = tempfile.TemporaryDirectory(prefix="c1_" + token, delete=False)
    with cluster as folder:
        data = Path(folder) / "cluster"
        with tempfile.NamedTemporaryFile(dir=folder, delete_on_close=False) as pw:
            pw.write((password + "\n").encode())
            pw.close()
            run("initdb", "-U", "c1_owner", "-D", data, "--auth=scram-sha-256",
                "--pwfile=" + pw.name, "--encoding=UTF8", "--locale=C", stdout=subprocess.DEVNULL)
        options = (f"-h 127.0.0.1 -p {port} -c cluster_name=c1_{token} "
                   "-c log_min_error_statement=panic -c log_parameter_max_length_on_error=0")
        if os.name != "nt":
            options += f" -k {folder}"
        run("pg_ctl", "-D", data, "-l", Path(folder) / "postgres.log", "-o", options, "-w", "start")
        try:
            exercise(port, token, args)
        finally:
            run("pg_ctl", "-D", data, "-m", "fast", "-t", "300", "-w", "stop")
            cluster.cleanup()


if __name__ == "__main__":
    main()
