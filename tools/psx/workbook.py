"""Stream the approved worksheet layouts, retaining exceptional cell states."""
from datetime import date, timedelta
from decimal import Decimal
from io import BytesIO
from pathlib import Path
import re
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

from defusedxml import ElementTree as XML

S = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
INDEX = ("Date", "Index", "Open", "High", "Low", "Close", "Volume", "Value")
HEADERS = {
    "STOCKWISE": {
        "2021-2024": ("Date", "SYMBOL_CODE", "OPEN_PRICE", "CLOSING_PRICE", "HIGH", "LOW", "TRADED_VOLUME"),
        "2025-2026": ("Date", "SYMBOL_CODE", "OpenPrice", "ClosePrice", "HighestPrice", "LowestPrice", "TotalVolumeTrade"),
    },
    "INDICES": {"KSE100": INDEX, "KSEALL": INDEX},
}


def _require(valid):
    if not valid:
        raise ValueError("unsupported workbook structure")


def _structure(book, role):
    parts = book.infolist()
    _require(len(parts) <= 64 and sum(p.file_size for p in parts) <= 256 * 1024**2)
    _require(len(set(p.filename.casefold() for p in parts)) == len(parts))
    for part in parts:
        name = part.filename
        _require(not part.flag_bits & 1 and part.compress_type in (ZIP_DEFLATED, ZIP_STORED))
        _require(not name.startswith("/") and ".." not in name and "\\" not in name)
        if part.is_dir():
            _require(part.file_size == 0)
            continue
        _require(name.endswith((".xml", ".rels")) and "externalLinks" not in name)
        _require(part.file_size <= 200 * max(1, part.compress_size))
        if not name.startswith("xl/worksheets/sheet"):
            _require(part.file_size <= 2 * 1024**2)
        if name.endswith(".rels"):
            for link in XML.fromstring(book.read(part), forbid_dtd=True):
                _require(link.get("TargetMode", "Internal") == "Internal")

    root = XML.fromstring(book.read("xl/workbook.xml"), forbid_dtd=True)
    _require(root.tag == S + "workbook" and root.find(S + "externalReferences") is None)
    props = root.find(S + "workbookPr")
    epoch = props.get("date1904", "0") if props is not None else "0"
    _require(epoch in ("0", "1", "true", "false"))
    relationships = XML.fromstring(book.read("xl/_rels/workbook.xml.rels"), forbid_dtd=True)
    targets = {link.get("Id"): link.get("Target") for link in relationships
               if link.get("Type") == R + "/worksheet"}
    sheets = root.findall(f"{S}sheets/{S}sheet")
    _require([s.get("name") for s in sheets] == list(HEADERS[role]))
    paths = []
    for sheet in sheets:
        _require(sheet.get("state", "visible") == "visible")
        target = targets.get(sheet.get(f"{{{R}}}id"), "")
        _require(re.fullmatch(r"(?:/xl/)?worksheets/sheet[0-9]+\.xml", target))
        paths.append(target[1:] if target.startswith("/") else "xl/" + target)
    _require(len(set(paths)) == len(paths))
    strings = []
    if "xl/sharedStrings.xml" in book.namelist():
        shared = XML.fromstring(book.read("xl/sharedStrings.xml"), forbid_dtd=True)
        strings = ["".join(s.itertext()) for s in shared.findall(S + "si")]
    return paths, strings, epoch in ("true", "1")


def _cell(c, strings):
    kind = c.get("t", "n")
    _require(c.find(S + "f") is None)
    text = c.findtext(S + "v")
    if kind == "s":
        _require(text and text.isdecimal() and len(text) < 9 and int(text) < len(strings))
        text = strings[int(text)]
    elif kind == "inlineStr":
        text = "".join(t.text or "" for t in c.iter(S + "t"))
    _require(text is None or len(text) <= 1024)
    return kind, text


def _session(cell, epoch1904):
    kind, raw = cell
    if kind != "n" or not raw or not re.fullmatch(r"[0-9]{1,7}(?:\.0+)?", raw):
        return None
    serial = int(raw.split(".")[0])
    if not epoch1904 and serial in (0, 60):
        return None
    start = date(1904, 1, 1) if epoch1904 else date(1899, 12, 31)
    try:
        return start + timedelta(days=serial - int(not epoch1904 and serial > 60))
    except OverflowError:
        return None


def _number(raw, volume):
    if not re.fullmatch(r"[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[Ee][+-]?[0-9]{1,3})?", raw):
        return None
    value = Decimal(raw)
    digits, scale = (24, 4) if volume else (16, 8)
    if value.adjusted() >= digits or value.as_tuple().exponent < -scale:
        return None
    return value


def _observation(sheet, number, cells, epoch1904):
    stock = sheet in HEADERS["STOCKWISE"]
    order = ("open", "close", "high", "low", "volume") if stock else (
        "open", "high", "low", "close", "volume", "value")
    session = _session(cells[0], epoch1904)
    kind, identifier = cells[1]
    cell_type = {"n": "NUMERIC", "s": "TEXT", "inlineStr": "TEXT", "str": "TEXT"}.get(kind, "OTHER")
    if not identifier:
        cell_type = "MISSING"
    meta = {"date": cells[0], "identifier": cells[1]}
    flags = []
    if session is None:
        flags.append("INVALID_DATE")
    if (not identifier or not identifier.strip() or cell_type == "OTHER"
            or (cell_type == "NUMERIC" and not re.fullmatch(r"[0-9]+", identifier))):
        flags.append("INVALID_IDENTIFIER")
    invalid = bool(flags)
    values = {"value": None}
    for key, (kind, text) in zip(order, cells[2:], strict=True):
        meta[key] = [kind, text]
        values[key] = None
        if text is None or text == "":
            flags.append("MISSING_" + key.upper())
            continue
        value = _number(text, key == "volume") if kind == "n" else None
        if value is None:
            invalid = True
            flags.append("INVALID_" + key.upper())
            continue
        values[key] = value
        if value == 0:
            flags.append("ZERO_" + key.upper())
        if value < 0:
            flags.append("NEGATIVE_" + key.upper())
            invalid |= key in ("volume", "value")
        if key == "volume" and value != value.to_integral_value():
            flags.append("FRACTIONAL_VOLUME")
            invalid = True

    o, h, low, c, v = (values[k] for k in ("open", "high", "low", "close", "volume"))
    incomplete = None in (o, h, low, c)
    if incomplete and v is not None and v > 0:
        flags.append("POSITIVE_VOLUME_INCOMPLETE")
    bounds = []
    if h is not None and low is not None and h < low:
        bounds.append("INVERTED_RANGE")
    for name, price in (("OPEN", o), ("CLOSE", c)):
        if price is not None and ((h is not None and price > h) or (low is not None and price < low)):
            bounds.append(name + "_OUTSIDE_RANGE")
    flags.extend(bounds)
    if invalid:
        classification = "INVALID"
    elif incomplete:
        classification = "INCOMPLETE"
    elif bounds:
        classification = "RANGE_FAILURE"
    elif min(o, h, low, c) <= 0:
        classification = "NONPOSITIVE"
    else:
        classification = "VALID"
    return {
        "worksheet_name": sheet, "source_row": number,
        "series_code": "STOCKWISE" if stock else sheet,
        "source_identifier": identifier, "identifier_cell_type": cell_type,
        "trading_date": session, "structure_class": classification,
        "quality_flags": flags, "cell_metadata": meta,
        **{"reported_" + k: v for k, v in values.items()},
    }


def _sheet(stream, sheet, headers, strings, epoch1904):
    parent = None
    last = 0
    for event, node in XML.iterparse(stream, events=("start", "end"), forbid_dtd=True):
        if event == "start":
            if node.tag == S + "sheetData":
                _require(parent is None)
                parent = node
            continue
        if node.tag != S + "row":
            continue
        _require(parent is not None and node.get("r") == str(last + 1))
        last += 1
        _require(node.get("hidden", "0") in ("0", "false"))
        cells = [("absent", None)] * len(headers)
        for child in node:
            ref = child.get("r", "")
            _require(child.tag == S + "c" and ref and ref[1:] == str(last))
            col = ord(ref[0]) - ord("A")
            _require(0 <= col < len(headers) and cells[col][0] == "absent")
            cells[col] = _cell(child, strings)
        parent.clear()
        if last == 1:
            _require(tuple(text for _, text in cells) == headers)
        else:
            yield _observation(sheet, last, cells, epoch1904)
    _require(last > 1)


def rows(path: Path | bytes, role: str):
    """Read only caller-authenticated inputs. No archive extraction."""
    size = len(path) if isinstance(path, bytes) else path.stat().st_size
    _require(role in HEADERS and size <= 64 * 1024**2)
    with ZipFile(BytesIO(path) if isinstance(path, bytes) else path) as book:
        paths, strings, epoch = _structure(book, role)
        for (sheet, headers), part in zip(HEADERS[role].items(), paths, strict=True):
            with book.open(part) as stream:
                yield from _sheet(stream, sheet, headers, strings, epoch)
