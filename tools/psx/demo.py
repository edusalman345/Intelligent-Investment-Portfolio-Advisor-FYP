"""Explicit simulated reviews for the pinned fixtures, only inside check.py's new cluster."""
import json
import os
from pathlib import Path
import subprocess
import sys

from dbtest import connect

CLI = Path(__file__).with_name("importer.py")


def cli(mode, *args):
    role = "reviewer" if mode in ("promote", "activate", "rollback") else "importer"
    env = {k: v for k, v in os.environ.items() if not k.startswith("PSX_TEST_") or
           k in ("PSX_TEST_TOKEN", "PSX_TEST_PORT", "PSX_TEST_" + role.upper())}
    output = subprocess.check_output(
        [sys.executable, CLI, mode, "--confirm-synthetic", *map(str, args)], env=env)
    return json.loads(output)


def review(rid, *, discover=False):
    # The importer cannot create instruments or make any review decisions.
    assets = {}
    with connect() as owner, owner.transaction():
        for series, token in (("STOCKWISE", "SYN1"), ("KSE100", "KSE100"), ("KSEALL", "KSEALL")):
            owner.execute("""
                INSERT INTO public.assets(symbol,name,asset_type,exchange,currency,is_active)
                VALUES (%s,'Synthetic instrument',%s,'PSX','PKR',false)
                ON CONFLICT (symbol,exchange) DO NOTHING
            """, (token, "STOCK" if series == "STOCKWISE" else "INDEX"))
            asset = owner.execute("""
                SELECT id FROM public.assets WHERE symbol=%s AND exchange='PSX'
                AND NOT is_active AND name='Synthetic instrument'
            """, (token,)).fetchone()[0]
            assets[series] = (token, asset)
    with connect("reviewer") as reviewer, reviewer.transaction():
        for series, (token, asset) in assets.items():
            reviewer.execute("""
                SELECT psx_private.map_asset(%s,%s,%s,'2024-01-01',NULL,%s,'Synthetic mapping')
            """, (rid, series, token, asset))
            if discover:
                reviewer.execute("""
                    SELECT psx_private.approve_discovery(id,'Synthetic discovery')
                    FROM psx_private.instrument_resolutions WHERE release_id=%s AND asset_id=%s
                """, (rid, asset))
            fields = {"CLOSE": "OFFICIAL_CLOSE"}
            if series == "STOCKWISE":
                fields.update(OPEN="FIRST_TRADE", HIGH="HIGH", LOW="LOW", VOLUME="SHARES")
            else:
                fields["INDEX_METHOD"] = "POINTS"
            for field, meaning in fields.items():
                # Leave the earlier open unknown. Zero-volume carry-forward is not authorized.
                start = "2025-01-01" if field == "OPEN" else "2024-01-01"
                reviewer.execute("""
                    SELECT psx_private.review_field(%s,%s,%s,%s,NULL,%s,'Synthetic decision')
                """, (rid, series, field, start, meaning))
        reviewer.execute("""
            SELECT psx_private.approve(%s,'Synthetic display only',clock_timestamp()+interval '1 hour')
        """, (rid,))


def main():
    print("Dry run", cli("dry-run"))
    print("Temporary staging", cli("stage"))
    first = None
    for revision in (1, 2):
        release = cli("import", "--revision", revision)["release"]
        cli("verify", "--revision", revision)
        review(release)
        print("Canonical bars", cli("promote", "--target", release))
        cli("activate", "--target", release, *(("--expected", first) if first else ()))
        if first is None:
            first = release
    cli("rollback", "--expected", release, "--target", first)
    cli("rollback", "--expected", first)
    print("Restored first release, then disabled historical display.")


if __name__ == "__main__":
    main()
