"""Deterministic synthetic XLSX inputs for local validation."""
from datetime import date
import hashlib
from pathlib import Path
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG = "http://schemas.openxmlformats.org/package/2006/relationships"
TYPES = "application/vnd.openxmlformats-officedocument.spreadsheetml"
FILES = {"STOCKWISE": "stock.xlsx", "INDICES": "indices.xlsx"}


def _sheets(revision):
    early = (date(2024, 1, 2) - date(1899, 12, 30)).days
    late = (date(2025, 1, 2) - date(1899, 12, 30)).days
    stock = {
        "2021-2024": [
            ["Date", "SYMBOL_CODE", "OPEN_PRICE", "CLOSING_PRICE", "HIGH", "LOW", "TRADED_VOLUME"],
            [early, "SYN1", 10, 11, 12, 9, 100],
            [early, 123, 10, 11, 12, 9, 100],
            [early, "DUP", 10, 11, 12, 9, 100],
            [early, "DUP", 10, 11, 12, 9, 100],
            [early, "DUP", 10, 12, 12, 9, 100],
            [early, "ZERO", 0, 0, 0, 0, 0],
            [early, "RANGE", 10, 15, 12, 9, 100],
            [early, "BAD", 10, "invalid", 12, 9, 100],
            [early, "PREC", 10, 11.123456789, 12, 9, 100],
        ],
        "2025-2026": [
            ["Date", "SYMBOL_CODE", "OpenPrice", "ClosePrice", "HighestPrice", "LowestPrice", "TotalVolumeTrade"],
            [late, "SYN1", 10, 11.25 if revision == 1 else 11.50, 12, 9, 100],
            [late + 1, "SYN1", None, 11, None, None, 0],
            [late + 4, "SYN1", None, 12, None, None, 25],
        ],
    }
    indices = {
        series: [
            ["Date", "Index", "Open", "High", "Low", "Close", "Volume", "Value"],
            [late, series, 200, 220, 190, 210, 150, 12345.67],
        ]
        for series in ("KSE100", "KSEALL")
    }
    return {"STOCKWISE": stock, "INDICES": indices}


def _xml_sheet(records):
    yield f'<worksheet xmlns="{MAIN}"><sheetData>'
    for number, record in enumerate(records, 1):
        xml = [f'<row r="{number}">']
        for col, value in zip("ABCDEFGH", record):
            if value is None:
                continue
            ref = f"{col}{number}"
            if isinstance(value, str):
                xml.append(f'<c r="{ref}" t="inlineStr"><is><t>{escape(value)}</t></is></c>')
            else:
                xml.append(f'<c r="{ref}"><v>{value}</v></c>')
        xml.append("</row>")
        yield "".join(xml)
    yield "</sheetData></worksheet>"


def _write(path, sheets, *, compress_sheets=False):
    # ZipInfo fixes timestamps. Stored entries avoid compressor-version drift.
    with ZipFile(path, "x") as archive:
        def entry(name):
            info = ZipInfo(name)
            # Canonical ZIP creator byte. Python defaults to 3 on Linux and 0 on Windows.
            info.create_system = 0
            return info

        def put(name, content):
            archive.writestr(entry(name), content.encode("utf-8"))

        parts = []
        links = []
        names = []
        for i, (name, records) in enumerate(sheets.items(), 1):
            part = f"worksheets/sheet{i}.xml"
            parts.append(f'<Override PartName="/xl/{part}" ContentType="{TYPES}.worksheet+xml"/>')
            links.append(f'<Relationship Id="rId{i}" Type="{REL}/worksheet" Target="{part}"/>')
            names.append(f'<sheet name="{name}" sheetId="{i}" r:id="rId{i}"/>')
            info = entry("xl/" + part)
            if compress_sheets:
                info.compress_type = ZIP_DEFLATED
            with archive.open(info, "w") as stream:
                for chunk in _xml_sheet(records):
                    stream.write(chunk.encode("utf-8"))

        put("[Content_Types].xml",
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            f'<Override PartName="/xl/workbook.xml" ContentType="{TYPES}.sheet.main+xml"/>'
            + "".join(parts) + "</Types>")
        put("_rels/.rels",
            f'<Relationships xmlns="{PKG}"><Relationship Id="rId1" Type="{REL}/officeDocument" '
            'Target="xl/workbook.xml"/></Relationships>')
        put("xl/workbook.xml", f'<workbook xmlns="{MAIN}" xmlns:r="{REL}"><workbookPr date1904="0"/>'
            + "<sheets>" + "".join(names) + "</sheets></workbook>")
        put("xl/_rels/workbook.xml.rels", f'<Relationships xmlns="{PKG}">'
            + "".join(links) + "</Relationships>")


def generate(directory: Path, revision: int = 1) -> dict[str, str]:
    """Create a new input pair without replacing existing files."""
    if revision not in (1, 2):
        raise ValueError("unsupported synthetic revision")
    directory.mkdir(parents=True, exist_ok=True)
    if any((directory / name).exists() for name in FILES.values()):
        raise FileExistsError("fixture already exists")
    digests = {}
    for role, sheets in _sheets(revision).items():
        path = directory / FILES[role]
        _write(path, sheets)
        with path.open("rb") as stream:
            digests[role] = hashlib.file_digest(stream, "sha256").hexdigest()
    return digests
