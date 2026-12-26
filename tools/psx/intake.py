"""Rehearse controlled intake on a fresh generated pair. No official capability."""
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import hashlib
import json
import os
from pathlib import Path
import stat
import sys
import tempfile

import importer
import synthetic


@dataclass(frozen=True)
class FileApproval:
    role: str
    name: str
    sha256: str


@dataclass(frozen=True)
class Approval:
    root: Path
    files: tuple[FileApproval, ...]
    permission: str
    expires: datetime
    purpose: str


def _fixture(root):
    return Approval(root, (
        FileApproval("STOCKWISE", synthetic.FILES["STOCKWISE"], importer.STOCK[1]),
        FileApproval("INDICES", synthetic.FILES["INDICES"], importer.INDEX),
    ), "simulation-only", datetime.now(timezone.utc) + timedelta(minutes=5), "synthetic-dry-run")


def _require(condition):
    if not condition:
        raise PermissionError("Intake denied")


def _authorize(request, trusted):
    # The trusted approval is created internally. No external authority is installed.
    _require(request == trusted and request.purpose == "synthetic-dry-run")
    _require(request.permission == "simulation-only" and request.expires > datetime.now(timezone.utc))
    _require(request.files == _fixture(trusted.root).files)
    _require(not any(k.startswith("PG") or k in ("DATABASE_URL", "TEST_DATABASE_URL")
                     for k in os.environ))
    _require(os.environ.get("NODE_ENV", "").lower() != "production")


def _plain(info):
    return not (stat.S_ISLNK(info.st_mode) or
                getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT)


def _snapshot(root, item):
    path = root / item.name
    _require(path.parent == root and path.name == synthetic.FILES[item.role])
    before = path.lstat()
    _require(_plain(before) and stat.S_ISREG(before.st_mode) and before.st_nlink == 1)
    _require(0 < before.st_size <= 64 * 1024**2)
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0)
    with os.fdopen(os.open(path, flags), "rb") as stream:
        opened = os.fstat(stream.fileno())
        _require(os.path.samestat(before, opened) and opened.st_nlink == 1)
        payload = stream.read(before.st_size + 1)
        _require(len(payload) == before.st_size and os.path.samestat(opened, path.lstat()))
    _require(hashlib.sha256(payload).hexdigest() == item.sha256)
    return payload


def _inspect(request, trusted):
    _authorize(request, trusted)
    root = trusted.root
    _require(root.is_absolute() and root.resolve(strict=True) == root)
    _require(all(_plain(part.lstat()) for part in (root, *root.parents)))
    _require(set(os.listdir(root)) == {item.name for item in trusted.files})
    # Parse precisely the immutable bytes authenticated above. No second path open.
    snapshots = {item.role: _snapshot(root, item) for item in trusted.files}
    identifiers, duplicate_keys = set(), set()
    sessions = {series: set() for series in ("STOCKWISE", "KSE100", "KSEALL")}
    volume = Counter()

    def observe(role, row):
        day = row["trading_date"]
        if day is not None:
            sessions[row["series_code"]].add(day)
        if role == "STOCKWISE":
            identifier = row["source_identifier"]
            if identifier is not None:
                identifiers.add(identifier)
            if {"EXACT_DUPLICATE", "CONFLICTING_DUPLICATE"}.intersection(row["quality_flags"]):
                duplicate_keys.add((identifier, day))
            v = row["reported_volume"]
            kind = "missing" if v is None else "zero" if v == 0 else "positive" if v > 0 else "negative"
            volume[(row["structure_class"], kind)] += 1

    classes, sheets = importer.parse(snapshots, observe)
    _authorize(request, trusted)
    return {
        "classes": classes,
        "sheets": sheets,
        "observations": {role: sum(counts.values()) for role, counts in sheets.items()},
        "stock_identifiers": len(identifiers),
        "stock_duplicate_keys": len(duplicate_keys),
        "trading_dates": len(set.union(*sessions.values())),
        "aligned_sessions": sessions["STOCKWISE"] == sessions["KSE100"] == sessions["KSEALL"],
        "stock_volume": {f"{category}_{kind}": n for (category, kind), n in volume.items()},
    }


def dry_run(source):
    # Reject before inspecting paths, credentials, manifests or workbooks.
    _require(source == "synthetic")
    with tempfile.TemporaryDirectory(prefix="synthetic_intake_") as folder:
        trusted = _fixture(Path(folder).resolve(strict=True))
        _authorize(trusted, trusted)
        synthetic.generate(trusted.root)
        return _inspect(trusted, trusted)


if __name__ == "__main__":
    try:
        _require(sys.argv[1:] == ["dry-run", "synthetic"])
        print(json.dumps(dry_run("synthetic"), sort_keys=True))
    except Exception:
        raise SystemExit("Intake denied or validation failed.") from None
