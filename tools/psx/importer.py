"""The fixture CLI accepts only generated files. The academic entry point authenticates its own inputs."""
import argparse
from collections import Counter
from contextlib import contextmanager
import hashlib
import json
from pathlib import Path
import tempfile
from uuid import UUID, uuid4

from psycopg.types.json import Jsonb

from dbtest import connect
import synthetic
import workbook

VERSIONS = "parser1:mapping1:structure1:synthetic-policy1"
STOCK = {1: "802557e572fcd996561e233fb870ffd451b8c3d636a273f07574de18a743abee",
         2: "f44946e4f8d629787a11ce173d2f543cfae1764a6990959f4abbb843d37ec3b7"}
INDEX = "27aa9ee98c25e3cd5ebd8b0f36f880302ed15ffa6881545cbf1cfc799454b0c2"
FIELDS = ("worksheet_name source_row series_code source_identifier identifier_cell_type "
          "trading_date reported_open reported_high reported_low reported_close reported_volume "
          "reported_value cell_metadata structure_class quality_flags").split()
CLASSES = ("VALID", "INCOMPLETE", "RANGE_FAILURE", "NONPOSITIVE", "INVALID", "TOTAL")


def fingerprint(revision):
    return _fingerprint(STOCK[revision], INDEX)


def _fingerprint(stock, index):
    return hashlib.sha256(f"{VERSIONS}:{stock}:{index}".encode()).hexdigest()


@contextmanager
def inputs(revision):
    with tempfile.TemporaryDirectory(prefix="c1_fixture_") as directory:
        root = Path(directory)
        expected = {"STOCKWISE": STOCK[revision], "INDICES": INDEX}
        synthetic.generate(root, revision)
        files = {}
        for role, name in synthetic.FILES.items():
            path = root / name
            with path.open("rb") as f:
                if hashlib.file_digest(f, "sha256").hexdigest() != expected[role]:
                    raise ValueError("Unexpected fixture")
            files[role] = path
        yield files, expected


def parse(files, sink=None):
    """Caller must authenticate the bounded pair. Store only key digests for duplicate detection."""
    stats, sheets, seen = Counter(dict.fromkeys(CLASSES, 0)), {}, {}
    # A single digest suffices until a key has conflicting representations.
    variants = {}
    for role, path in files.items():
        sheets[role] = Counter()
        for row in workbook.rows(path, role):
            sheets[role][row["worksheet_name"]] += 1
            stats["TOTAL"] += 1
            stats[row["structure_class"]] += 1
            key = (row["series_code"], row["source_identifier"], row["trading_date"])
            digest = hashlib.sha256(json.dumps(row["cell_metadata"], sort_keys=True).encode()).digest()
            if None not in key:
                first = seen.get(key)
                if first is None:
                    seen[key] = digest
                else:
                    if first == digest or digest in variants.get(key, ()):
                        code = "EXACT_DUPLICATE"
                    else:
                        code = "CONFLICTING_DUPLICATE"
                        variants.setdefault(key, set()).add(digest)
                    stats[code] += 1
                    row["quality_flags"].append(code)
            if sink is not None:
                sink(role, row)
    return dict(stats), sheets


def stage(db, files):
    db.execute("""
        CREATE TEMP TABLE incoming (
            role text, worksheet_name text, source_row int, series_code text, source_identifier text,
            identifier_cell_type text, trading_date date, reported_open numeric, reported_high numeric,
            reported_low numeric, reported_close numeric, reported_volume numeric, reported_value numeric,
            cell_metadata jsonb, structure_class text, quality_flags text[]
        ) ON COMMIT DROP
    """)
    with db.cursor() as cur, cur.copy("COPY pg_temp.incoming FROM STDIN") as copy:
        def write(role, row):
            row["cell_metadata"] = Jsonb(row["cell_metadata"])
            copy.write_row([role] + [row[k] for k in FIELDS])
        stats, sheets = parse(files, write)
    db.execute("""
        UPDATE pg_temp.incoming i SET quality_flags=array_append(i.quality_flags, 'DUPLICATE')
        FROM (SELECT series_code,source_identifier,trading_date FROM pg_temp.incoming
              GROUP BY 1,2,3 HAVING count(*)>1) d
        WHERE (i.series_code,i.source_identifier,i.trading_date)=
              (d.series_code,d.source_identifier,d.trading_date)
    """)
    if db.execute("SELECT count(*) FROM pg_temp.incoming").fetchone()[0] != stats["TOTAL"]:
        raise ValueError("COPY count mismatch")
    return stats, sheets


def persist(db, rid, files, hashes, sheets, *, versions=VERSIONS, names=None):
    for role, path in files.items():
        file_id = uuid4()
        db.execute("""
            INSERT INTO psx_private.dataset_files
              (id,release_id,ingestion_run_id,file_role,original_filename,sha256,
               size_bytes,sheet_manifest,observation_count)
            SELECT %s,source_id,run_id,%s,%s,%s,%s,%s,%s
            FROM psx_private.dataset_releases WHERE source_id=%s
        """, (file_id, role, names[role] if names else path.name, hashes[role],
              len(path) if isinstance(path, bytes) else path.stat().st_size,
              Jsonb({"sheets": dict(sheets[role]), "versions": versions}),
              sum(sheets[role].values()), rid))
        columns = ",".join(FIELDS)  # static allowlist, no workbook text
        db.execute(f"""
            INSERT INTO psx_private.historical_observations(release_id,file_id,{columns})
            SELECT %s,%s,{columns} FROM pg_temp.incoming WHERE role=%s
        """, (rid, file_id, role))
    return db.execute("SELECT psx_private.reconcile(%s)", (rid,)).fetchone()[0]


def verify(db, rid, stats, hashes):
    stored = db.execute("""
        SELECT reconciliation FROM psx_private.dataset_releases WHERE source_id=%s
    """, (rid,)).fetchone()
    manifest = dict(db.execute("""
        SELECT file_role,sha256 FROM psx_private.dataset_files WHERE release_id=%s
    """, (rid,)))
    counts = dict(db.execute("""
        SELECT structure_class,count(*) FROM psx_private.historical_observations
        WHERE release_id=%s GROUP BY 1
    """, (rid,)))
    if (not stored or manifest != hashes or stored[0] != {k: stats[k] for k in CLASSES}
            or any(counts.get(k, 0) != stats[k] for k in CLASSES[:-1])):
        raise ValueError("Reconciliation failure")


def ingest(mode, revision):
    with inputs(revision) as (files, hashes):
        if mode in ("inspect", "dry-run"):
            stats, sheets = parse(files)
            return {"sheets": sheets, "sha256": hashes} if mode == "inspect" else stats
        return _load(mode, files, hashes)


def _load(mode, files, hashes):
    """Shared transaction for already authenticated synthetic pairs."""
    with connect("importer") as db, db.transaction():
        if mode == "stage":
            return stage(db, files)[0]
        fp = _fingerprint(hashes["STOCKWISE"], hashes["INDICES"])
        if mode == "import":
            rid = db.execute("SELECT psx_private.start_import(%s)", (fp,)).fetchone()[0]
        elif mode != "verify":
            raise ValueError("Unsupported operation")
        rid, state = db.execute("""
            SELECT source_id,state FROM psx_private.dataset_releases WHERE fingerprint=%s
        """, (fp,)).fetchone()
        if state == "LOADING" and mode == "import":
            stats, sheets = stage(db, files)
            persist(db, rid, files, hashes, sheets)
        else:
            stats, _ = parse(files)
        verify(db, rid, stats, hashes)
        return {"release": str(rid), "counts": stats}


def operate(mode, target, expected):
    if not target and mode != "rollback":
        raise ValueError("Target required")
    with connect("reviewer") as db, db.transaction():
        if mode == "promote":
            return {"promoted": db.execute("SELECT psx_private.promote(%s)", (target,)).fetchone()[0]}
        if mode not in ("activate", "rollback"):
            raise ValueError("Unsupported operation")
        db.execute("SELECT pg_advisory_xact_lock(7402302)")
        if target:
            state = db.execute("""
                SELECT state FROM psx_private.dataset_releases WHERE source_id=%s
            """, (target,)).fetchone()[0]
            if state != ("APPROVED" if mode == "activate" else "RETIRED"):
                raise ValueError("Unexpected target state")
        db.execute("SELECT psx_private.switch_release(%s,%s)", (target, expected))
        return {"active": str(target) if target else None}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["inspect", "dry-run", "stage", "import", "verify",
                                         "promote", "activate", "rollback"])
    parser.add_argument("--revision", type=int, choices=[1, 2], default=1)
    parser.add_argument("--target", type=UUID)
    parser.add_argument("--expected", type=UUID)
    parser.add_argument("--confirm-synthetic", action="store_true")
    args = parser.parse_args()
    if args.mode not in ("inspect", "dry-run") and not args.confirm_synthetic:
        parser.error("Explicit --confirm-synthetic required")
    try:
        if args.mode in ("promote", "activate", "rollback"):
            result = operate(args.mode, args.target, args.expected)
        else:
            result = ingest(args.mode, args.revision)
    except Exception:
        raise SystemExit("Synthetic operation failed; no source rows or connection details logged.") from None
    print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
