"""C.1 connections are confined to a disposable local cluster created by the test runner."""
import os
import re

import psycopg


def connect(role="owner"):
    token = os.environ["PSX_TEST_TOKEN"]
    port = int(os.environ["PSX_TEST_PORT"])
    if not re.fullmatch("[0-9a-f]{32}", token) or not 10240 <= port <= 65535:
        raise ValueError("Disposable cluster required")
    if role not in ("owner", "importer", "reviewer", "reader", "app"):
        raise ValueError("Unknown role")
    if any(k.startswith("PG") for k in os.environ):
        raise ValueError("Do not inherit PostgreSQL configuration")
    database = f"psx_{token}_test"
    login = f"c1_{role}"
    con = psycopg.connect(host="127.0.0.1", hostaddr="127.0.0.1", port=port, dbname=database,
                          user=login, password=os.environ[f"PSX_TEST_{role.upper()}"],
                          autocommit=True, connect_timeout=4, sslmode="disable")
    try:
        identity = con.execute("""
            SELECT current_database(), session_user, current_setting('cluster_name'),
                   host(inet_server_addr()), inet_server_port()
        """).fetchone()
        if identity != (database, login, "c1_" + token, "127.0.0.1", port):
            raise ValueError("Unexpected cluster")
        if role != "owner":
            con.execute(psycopg.sql.SQL("SET ROLE {}").format(psycopg.sql.Identifier("psx_" + role)))
        return con
    except BaseException:
        con.close()
        raise
