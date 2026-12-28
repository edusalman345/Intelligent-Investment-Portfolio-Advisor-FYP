"""Explicit local academic run. No private identifiers or hashes in source or logs."""
from collections import Counter
from pathlib import Path
import hashlib
import os
import re
import sys
import subprocess
import json
import psycopg

import importer
import intake


def require(ok):
    if not ok:
        raise ValueError("Private reconciliation failed")


def authorize():
    require(os.environ.get("NODE_ENV", "development") == "development")
    require(os.environ.get("CI") is None and os.environ.get("PSX_LOCAL_AUTH") == "academic")
    require(not any(k.startswith("PG") or k in ("DATABASE_URL","TEST_DATABASE_URL") for k in os.environ))


def restricted(root):
    """Refuse broad access and redirected paths on the Windows custody machine."""
    require(os.name == "nt")
    check = """
    $ErrorActionPreference='Stop'
    $allowed=@('S-1-5-18',[Security.Principal.WindowsIdentity]::GetCurrent().User.Value)
    $p=$env:PSX_CHECK_PATH
    $item=Get-Item -LiteralPath $p -Force
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { exit 1 }
    foreach ($entry in (Get-Acl -LiteralPath $p).Access) {
      if ($entry.AccessControlType -eq 'Allow' -and
          $entry.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value -notin $allowed) { exit 1 }
    }
    foreach ($sync in (Get-ChildItem Env:OneDrive*)) {
      if ($sync.Value -and $item.FullName.StartsWith($sync.Value,[StringComparison]::OrdinalIgnoreCase)) { exit 1 }
    }
    """
    result = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", check],
                            env={**os.environ, "PSX_CHECK_PATH": str(root)},
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=20)
    require(result.returncode == 0)


def snapshots():
    authorize()
    root = Path(os.environ["PSX_CUSTODY"]) / "PSX"
    require(root.is_absolute() and root.resolve(strict=True) == root)
    require(all(intake._plain(p.lstat()) for p in [root, *root.parents]))
    restricted(root.parent)
    restricted(root)
    checkpoint = Path(os.environ["PSX_BASELINE"]).read_text(encoding="utf8")
    pairs = re.findall(r"^(.+?\.xlsx)\s+([a-fA-F0-9]{64})$", checkpoint, re.M)
    require(len(pairs) == 2 and set(os.listdir(root)) == {p for p, _ in pairs})
    data, hashes, names = {}, {}, {}
    for role, (name, digest) in zip(("STOCKWISE","INDICES"), pairs, strict=True):
        digest = digest.lower()
        require(Path(name).name == name)
        path = root / name
        restricted(path)
        before = path.lstat()
        require(intake._plain(before) and before.st_nlink == 1 and 0 < before.st_size <= 64*1024**2)
        with path.open("rb") as stream:
            require(os.path.samestat(before, os.fstat(stream.fileno())))
            payload = stream.read(before.st_size+1)
            require(os.path.samestat(before, path.lstat()) and len(payload) == before.st_size)
        require(hashlib.sha256(payload).hexdigest() == digest)
        data[role], hashes[role], names[role] = payload, digest, name
    return data, hashes, names, checkpoint


def inspect(data, checkpoint):
    dates = {key:set() for key in ("STOCKWISE","KSE100","KSEALL")}
    symbols, counts = set(), Counter()
    def collect(role, row):
        series = row["series_code"]
        day = row["trading_date"]
        require(day is not None and row["source_identifier"])
        if role == "INDICES":
            require(day not in dates[series])
        dates[series].add(day)
        if row["structure_class"] == "RANGE_FAILURE":
            counts[role] += 1
        if role == "STOCKWISE":
            symbols.add(row["source_identifier"])
            v = row["reported_volume"]
            require(v is not None and v >= 0)
            counts["zero"] += v == 0
            if row["structure_class"] == "INCOMPLETE":
                require(row["reported_close"] is not None and
                        all(row["reported_"+key] is None for key in ("high","low","open")))
                counts["empty" if v == 0 else "positive"] += 1
    stats, sheets = importer.parse(data, collect)
    require(stats["INVALID"] == 0 and not stats.get("EXACT_DUPLICATE") and not stats.get("CONFLICTING_DUPLICATE"))
    sessions = dates["STOCKWISE"]
    require(sessions == dates["KSE100"] == dates["KSEALL"])
    stock = list(sheets["STOCKWISE"].values())
    actual = [stats["TOTAL"], sum(stock), *stock, sheets["INDICES"]["KSE100"],
              sheets["INDICES"]["KSEALL"], len(symbols), len(sessions),
              *map(int, min(sessions).isoformat().split("-")), *map(int, max(sessions).isoformat().split("-")),
              stats["VALID"], stats["INCOMPLETE"], stats["RANGE_FAILURE"], stats["NONPOSITIVE"],
              stats["TOTAL"], counts["empty"], counts["positive"], counts["STOCKWISE"],
              counts["INDICES"], counts["zero"]]
    block = re.search(r"^([\d,]+ observations = .*?)\. Prior-close", checkpoint, re.M | re.S)
    require(block)
    expected = [int(n.replace(",","")) for n in re.findall(r"\d[\d,]*", block[1].replace("KSE-100","index"))]
    require(actual == expected)
    authorize()
    return stats, sheets


VERSION = "academic-v1"


def connection(login):
    authorize()
    account = {"loader":"psx_importer", "analyst":"psx_reviewer"}[login]
    private = Path(os.environ["PSX_CUSTODY"]) / "local"
    for path in (private.parent, private, private / "local.json", private / "db"):
        restricted(path)
    keys = json.loads((private / "local.json").read_text())
    db = psycopg.connect(dbname="psx_academic", user=login, password=keys[login],
                         host="127.0.0.1", port=int(keys["port"]), connect_timeout=5)
    require(db.execute("SHOW cluster_name").fetchone()[0] == "academic_history")
    db.execute("SET ROLE " + account)
    return db


def store(data, hashes, names, stats, sheets):
    fingerprint = hashlib.sha256((VERSION + hashes["STOCKWISE"] + hashes["INDICES"]).encode()).hexdigest()
    with connection("loader") as db:
        rid = db.execute("SELECT psx_private.start_academic(%s)", (fingerprint,)).fetchone()[0]
        state = db.execute("SELECT state FROM psx_private.dataset_releases WHERE source_id=%s",
                           (rid,)).fetchone()[0]
        if state == "LOADING":
            require(importer.stage(db, data) == (stats, sheets))
            print("COPY staging reconciled", flush=True)
            importer.persist(db, rid, data, hashes, sheets, versions=VERSION, names=names)
        else:
            require(state in ("RECONCILED", "APPROVED", "ACTIVE"))
        importer.verify(db, rid, stats, hashes)
        authorize()
    return rid


if __name__ == "__main__":
    try:
        require(sys.argv[1:] in (["dry-run"], ["import"]))
        data, hashes, names, baseline = snapshots()
        print("Private hashes verified", flush=True)
        stats, sheets = inspect(data, baseline)
        print("Reconciled observations", stats["TOTAL"], flush=True)
        if sys.argv[1] == "import":
            release = store(data, hashes, names, stats, sheets)
            require(release == store(data, hashes, names, stats, sheets))
            print("Verified committed release and idempotent replay")
    except Exception as exc:
        import traceback
        print(type(exc).__name__, [(x.name,x.lineno) for x in traceback.extract_tb(exc.__traceback__)])
        raise SystemExit(1) from None
