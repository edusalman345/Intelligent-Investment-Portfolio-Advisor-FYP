"""Reviewed OGDC pilot. Historical descriptive activity only, no adjusted returns."""
from datetime import date
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

import academic
import json
import os
from pathlib import Path
from uuid import UUID
from features import prepare
from market_model import evaluate

# Issuer's dividend chronology, D-93 through D-100, book-closure start dates.
# Exclude the preceding seven calendar days and through the second day after.
CLOSURES = tuple(map(date.fromisoformat, (
    "2025-03-11", "2025-05-12", "2025-10-22", "2025-11-10",
    "2026-03-06", "2026-05-11", "2026-10-08", "2026-11-11",
)))
START = date(2025, 1, 1)
END = date(2027, 1, 1)


def eligible_day(day):
    return START <= day < END and all(not -7 <= (day - d).days <= 2 for d in CLOSURES)


def analyze(db, rid, asset):
    sessions = [item[0] for item in db.execute("""
        SELECT DISTINCT trading_date FROM psx_private.historical_observations
        WHERE release_id=%s AND series_code='KSE100' AND trading_date>=%s AND trading_date<%s
        ORDER BY trading_date""", (rid, START, END))]
    with db.cursor(row_factory=dict_row) as cursor:
        rows = cursor.execute("""
          SELECT o.release_id,o.asset_id,o.resolution_id,o.series_code,o.source_identifier,
                 o.trading_date,o.selected,o.reported_high,o.reported_low,o.reported_close,
                 o.reported_volume,o.structure_class,o.quality_flags,
                 h.close IS NOT NULL AS close_verified,h.volume IS NOT NULL AS volume_verified
          FROM psx_private.historical_observations o
          LEFT JOIN psx_private.history h USING (release_id,asset_id,trading_date,series_code)
          WHERE o.release_id=%s AND o.source_identifier='OGDC' AND o.series_code='STOCKWISE'
            AND o.trading_date>=%s AND o.trading_date<%s ORDER BY o.trading_date
        """, (rid, START, END)).fetchall()
    for row in rows:
        row["corporate_actions_reviewed"] = eligible_day(row["trading_date"])
        # Local academic descriptive analysis only, separate from general ML eligibility.
        row["ml_eligible"] = row["asset_id"] == asset and row["selected"] and row["close_verified"]
    profile = prepare(rows, release_id=rid, sessions=sessions,
                      train_end=sessions[int(len(sessions)*.6)-1],
                      validation_end=sessions[int(len(sessions)*.8)-1])
    report = evaluate(profile)
    report.update(symbol="OGDC", observations=len(rows))
    return report


def run():
    with academic.connection("analyst") as db:
        releases = db.execute("SELECT source_id,state FROM psx_private.dataset_releases").fetchall()
        academic.require(len(releases) == 1)
        rid, state = releases[0]
        asset = UUID(json.loads((Path(os.environ["PSX_CUSTODY"]) / "local" / "local.json").read_text())["pilot"])
        if state == "RECONCILED":
            db.execute("""SELECT psx_private.map_asset(%s,'STOCKWISE','OGDC',%s,%s,%s,
                'OGDCL Shares Information, ordinary shares, 2025-26')""", (rid, START, END, asset))
            db.execute("""SELECT psx_private.approve_discovery(id,'Local historical pilot')
                FROM psx_private.instrument_resolutions WHERE release_id=%s AND asset_id=%s""", (rid, asset))
            for field, meaning, header in (("CLOSE","OFFICIAL_CLOSE","ClosePrice"),
                                           ("VOLUME","SHARES","TotalVolumeTrade")):
                db.execute("""SELECT psx_private.review_field(%s,'STOCKWISE',%s,%s,%s,%s,%s)""",
                           (rid, field, START, END, meaning, "Stockwise 2025-26 " + header))
            db.execute("""SELECT psx_private.approve(%s,'Owner local academic session, 30-day local review limit',
                clock_timestamp()+interval '30 days')""", (rid,))
            db.execute("SELECT psx_private.switch_release(%s,NULL)", (rid,))
        else:
            academic.require(state == "ACTIVE")
        report = analyze(db, rid, asset)
        academic.authorize()
        db.execute("""INSERT INTO psx_private.market_reports(release_id,asset_id,report)
          VALUES(%s,%s,%s) ON CONFLICT DO NOTHING""", (rid, asset, Jsonb(report)))
        saved = db.execute("SELECT report FROM psx_private.current_reports WHERE asset_id=%s",
                           (asset,)).fetchone()[0]
        academic.require(all(saved[k] == v for k, v in report.items() if k != "seconds"))
    print("Eligible", report["eligible"], "observed", report["observations"])
    for part, counts in report["partitions"].items():
        print(part, counts["size"], "alerts", counts["alerts"], "baseline", counts["baseline"])


if __name__ == "__main__":
    try:
        run()
    except Exception as exc:
        import traceback
        print(type(exc).__name__, [(x.name,x.lineno) for x in traceback.extract_tb(exc.__traceback__)])
        raise SystemExit(1) from None
