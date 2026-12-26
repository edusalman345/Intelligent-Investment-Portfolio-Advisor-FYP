"""Opt-in scale acceptance run. Launch via check.py --scale only."""
from contextlib import contextmanager
import os
from statistics import median
import sys
from time import perf_counter
from uuid import UUID

from dbtest import connect
import demo
import importer
import scale_data as data


def peak_bytes():
    """Process high-water RSS, including interpreter and input generation."""
    if os.name == "nt":
        import ctypes as ct
        from ctypes import wintypes as win

        class Counters(ct.Structure):
            _fields_ = [("cb", win.DWORD), ("faults", win.DWORD),
                        ("peak", ct.c_size_t), ("rest", ct.c_size_t * 7)]

        counters = Counters()
        size = ct.sizeof(counters)
        if not ct.windll.psapi.GetProcessMemoryInfo(win.HANDLE(-1), ct.byref(counters), size):
            raise ct.WinError()
        return counters.peak
    import resource
    return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss * (1 if sys.platform == "darwin" else 1024)


def require(actual, expected):
    if actual != expected:
        raise ValueError(f"Scale acceptance mismatch: {actual} != {expected}")


@contextmanager
def timed(label, rows=0):
    start = perf_counter()
    yield
    seconds = perf_counter() - start
    rate = f" {rows / seconds:.1f} rows/s" if rows else ""
    print(f"{label}: {seconds:.3f}s{rate} peak_bytes={peak_bytes()}")


def snapshot(db, baseline=None):
    size, table, indexes, lsn = db.execute("""
        SELECT pg_database_size(current_database()), pg_table_size(oid),
               pg_indexes_size(oid), pg_current_wal_insert_lsn()
        FROM pg_class WHERE oid='psx_private.historical_observations'::regclass
    """).fetchone()
    wal = db.execute("SELECT pg_wal_lsn_diff(%s,%s)", (lsn, baseline or lsn)).fetchone()[0]
    print(f"bytes: database={size} observations={table} indexes={indexes} cumulative_wal={wal}")
    return lsn


def inventory(db):
    require(db.execute("""
        SELECT count(*), count(DISTINCT source_identifier) FILTER (WHERE series_code='STOCKWISE'),
               count(DISTINCT trading_date), count(*) FILTER (WHERE reported_volume=0),
               count(*) FILTER (WHERE 'EXACT_DUPLICATE'=ANY(quality_flags)),
               count(*) FILTER (WHERE 'CONFLICTING_DUPLICATE'=ANY(quality_flags))
        FROM psx_private.historical_observations
    """).fetchone(), (583928, 2067, 1255, 41415, 1255, 1255))
    require(db.execute("SELECT count(*) FROM psx_private.dataset_releases").fetchone(), (1,))
    require(db.execute("SELECT count(*) FROM psx_private.dataset_files").fetchone(), (2,))


def history(reader):
    asset = reader.execute("""
        SELECT asset_id FROM psx_private.history WHERE series_code='STOCKWISE' LIMIT 1
    """).fetchone()[0]
    for length in (30, 1255):
        samples = []
        for i in range(11):
            start = perf_counter()
            rows = reader.execute("""
                SELECT trading_date,close,volume,canonical_bar_id FROM psx_private.history
                WHERE asset_id=%s AND trading_date >= %s ORDER BY trading_date
            """, (asset, data.DAYS[-length])).fetchall()
            elapsed = 1000 * (perf_counter() - start)
            require(tuple(r[0] for r in rows), tuple(data.DAYS[-length:]))
            require(all(r[3] is not None for r in rows), True)
            if i:
                samples.append(elapsed)
        print(f"{length} sessions ms: median={median(samples):.3f} max={max(samples):.3f}")


def lifecycle(rid):
    with connect("reader") as reader, connect("app") as app:
        def visible():
            return reader.execute("SELECT count(*) FROM psx_private.history").fetchone()[0]

        with timed("review"):
            demo.review(rid)
        with timed("promotion"):
            require(importer.operate("promote", rid, None), {"promoted": 1255})
        require(visible(), 0)
        with timed("activation"):
            importer.operate("activate", rid, None)
        require(visible(), 3765)
        require(app.execute("SELECT count(*) FROM market_price_bars WHERE source_id=%s",
                            (rid,)).fetchone(), (0,))
        history(reader)
        importer.operate("rollback", None, rid)
        require(visible(), 0)
        importer.operate("rollback", rid, None)
        require(visible(), 3765)
        with connect("reviewer") as reviewer:
            reviewer.execute("SELECT psx_private.revoke_release(%s)", (rid,))
        require(visible(), 0)


def main():
    with connect() as db, data.inputs() as (files, hashes):
        print("fixture bytes", {role: path.stat().st_size for role, path in files.items()})
        with timed("dry run", 583928):
            stats, sheets = importer.parse(files)
            print(stats, sheets)
            require(stats, data.EXPECTED)
            require(sheets, data.SHEETS)
        baseline = snapshot(db)
        with timed("COPY import including verification and commit", 583928):
            result = importer._load("import", files, hashes)
            require(result["counts"], stats)
        snapshot(db, baseline)
        with timed("repeat", 583928):
            require(importer._load("import", files, hashes), result)
        inventory(db)
        db.execute("ANALYZE psx_private.historical_observations")
        lifecycle(UUID(result["release"]))
        snapshot(db, baseline)
        print("Scale checks passed")


if __name__ == "__main__":
    main()
