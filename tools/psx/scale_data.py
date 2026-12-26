"""Invented C.2 workbooks. No user-supplied paths or real exchange calendar."""
from contextlib import contextmanager
from datetime import date, timedelta
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory

import synthetic
from workbook import HEADERS

# The required worksheet names identify layouts only. Both sets of dates
# fall within demo.review's simulated permissions for full candle coverage.
DAYS = tuple(date(2025, 1, 6) + timedelta(days=i + 2 * (i // 5)) for i in range(1255))
EPOCH = date(1899, 12, 30)
SHEETS = {
    "STOCKWISE": {"2021-2024": 290654, "2025-2026": 290764},
    "INDICES": {"KSE100": 1255, "KSEALL": 1255},
}
EXPECTED = {
    "TOTAL": 583928, "VALID": 478508, "INCOMPLETE": 42670, "RANGE_FAILURE": 60240,
    "NONPOSITIVE": 1255, "INVALID": 1255, "EXACT_DUPLICATE": 1255,
    "CONFLICTING_DUPLICATE": 1255,
}
HASHES = {
    "STOCKWISE": "ae2effe7f118ea55f7311fab820b8581656f26f3287818d34047430afe4734ff",
    "INDICES": "18756fdc2d35055503c01b5fb72fc19a423357e644f5892a3571d08474553fd1",
}


def _stocks(day):
    serial = (DAYS[day] - EPOCH).days
    # One continuous pilot plus rotating cohorts. Two additional rows per
    # session repeat the same key, first unchanged and then with a new close.
    for slot in range(461 + int(day < 353)):
        number = 1 if slot == 0 else 2 + (day * 459 + slot - 1) % 2066
        symbol = f"SYN{number}"
        price = 20 + (number * 17 + day) % 500
        volume = (day + 1) * (slot + 1)
        if 10 <= slot < 44:
            yield serial, symbol, None, price, None, None, 0 if slot < 42 else volume
        elif slot == 92:
            yield serial, symbol, 0, 0, 0, 0, volume
        else:
            close = price + 1
            if 44 <= slot < 92:
                close = price + 5
            elif slot == 93:
                close = "invalid"
            elif slot == 94:
                volume = 0
            row = serial, symbol, price, close, price + 2, price - 1, volume
            yield row
            if slot == 95:
                yield row
                yield serial, symbol, price, price + 2, price + 2, price - 1, volume


def _records(role, sheet):
    yield HEADERS[role][sheet]
    if role == "STOCKWISE":
        for i in (range(627) if sheet == "2021-2024" else range(627, len(DAYS))):
            yield from _stocks(i)
    else:
        for i, day in enumerate(DAYS):
            level = (2000 if sheet == "KSE100" else 4000) + i
            yield (day - EPOCH).days, sheet, level, level + 2, level - 1, level + 1, 150 + i, 12345 + i


@contextmanager
def inputs():
    with TemporaryDirectory(prefix="c2_generated_") as directory:
        files = {}
        for role, name in synthetic.FILES.items():
            path = Path(directory) / name
            sheets = {sheet: _records(role, sheet) for sheet in SHEETS[role]}
            synthetic._write(path, sheets, compress_sheets=True)
            with path.open("rb") as stream:
                digest = hashlib.file_digest(stream, "sha256").hexdigest()
            if digest != HASHES[role]:
                raise ValueError("Unexpected synthetic scale fixture")
            files[role] = path
        yield files, HASHES.copy()
