"""Independent expectations for the deterministic synthetic workbook pair."""
from collections import Counter
from datetime import date
from decimal import Decimal
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from defusedxml.common import DTDForbidden

import synthetic
import workbook


class WorkbookTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.base = Path(folder.name)
        self.hashes = synthetic.generate(self.base)
        self.path = self.base / "stock.xlsx"

    def test_archive_directories_are_empty_only(self):
        with ZipFile(self.path, "a") as book:
            book.writestr("xl/theme/", b"")
        self.assertTrue(list(workbook.rows(self.path, "STOCKWISE")))
        with ZipFile(self.path, "a") as book:
            book.writestr("xl/extra/", b"hidden bytes")
        with self.assertRaises(ValueError):
            list(workbook.rows(self.path, "STOCKWISE"))

    def test_deterministic_no_overwrite_and_revision(self):
        self.assertEqual(self.hashes, synthetic.generate(self.base / "other"))
        changed = synthetic.generate(self.base / "new", 2)
        self.assertNotEqual(changed["STOCKWISE"], self.hashes["STOCKWISE"])
        self.assertEqual(changed["INDICES"], self.hashes["INDICES"])
        with self.assertRaises(FileExistsError):
            synthetic.generate(self.base)

    def test_stock_classification_and_provenance(self):
        stock = list(workbook.rows(self.path, "STOCKWISE"))
        self.assertEqual(len(stock), 12)
        self.assertEqual(Counter(s["structure_class"] for s in stock), {
            "VALID": 6, "RANGE_FAILURE": 1, "NONPOSITIVE": 1, "INVALID": 2, "INCOMPLETE": 2,
        })
        first = stock[0]
        self.assertEqual(first["worksheet_name"], "2021-2024")
        self.assertEqual(first["source_row"], 2)
        self.assertEqual(first["trading_date"], date(2024, 1, 2))
        self.assertEqual(first["identifier_cell_type"], "TEXT")
        self.assertEqual(first["reported_high"], 12)
        self.assertEqual(first["reported_low"], 9)
        self.assertEqual(first["reported_close"], 11)
        self.assertEqual(stock[1]["identifier_cell_type"], "NUMERIC")
        self.assertEqual(stock[1]["source_identifier"], "123")
        self.assertEqual(stock[2]["cell_metadata"], stock[3]["cell_metadata"])
        self.assertNotEqual(stock[2]["reported_close"], stock[4]["reported_close"])
        self.assertEqual(stock[5]["reported_close"], 0)
        self.assertIn("CLOSE_OUTSIDE_RANGE", stock[6]["quality_flags"])
        for i, raw in ((7, "invalid"), (8, "11.123456789")):
            self.assertIsNone(stock[i]["reported_close"])
            self.assertEqual(stock[i]["cell_metadata"]["close"][1], raw)
        self.assertEqual(stock[9]["worksheet_name"], "2025-2026")
        self.assertEqual(stock[9]["reported_close"], Decimal("11.25"))
        self.assertEqual(stock[9]["source_row"], 2)
        self.assertEqual(stock[10]["reported_volume"], 0)
        self.assertIsNone(stock[10]["reported_open"])
        self.assertEqual(stock[10]["cell_metadata"]["open"], ["absent", None])
        self.assertEqual(stock[11]["reported_volume"], 25)
        self.assertIn("POSITIVE_VOLUME_INCOMPLETE", stock[11]["quality_flags"])

    def test_fixture_hashes_ignore_os_zip_defaults(self):
        from unittest.mock import patch

        def unix_info(name):
            from zipfile import ZipInfo
            info = ZipInfo(name)
            info.create_system = 3
            return info

        with patch.object(synthetic, "ZipInfo", side_effect=unix_info):
            synthetic.generate(self.base / "unix")
        for name in synthetic.FILES.values():
            self.assertEqual((self.base / name).read_bytes(), (self.base / "unix" / name).read_bytes())

    def test_index_order_and_value(self):
        indices = list(workbook.rows(self.base / "indices.xlsx", "INDICES"))
        self.assertEqual([r["series_code"] for r in indices], ["KSE100", "KSEALL"])
        for row in indices:
            self.assertEqual(row["structure_class"], "VALID")
            self.assertEqual(row["reported_high"], 220)
            self.assertEqual(row["reported_low"], 190)
            self.assertEqual(row["reported_close"], 210)
            self.assertEqual(row["reported_value"], Decimal("12345.67"))

    def test_epoch_and_numeric_limits(self):
        self.assertEqual(workbook._session(("n", "59"), False), date(1900, 2, 28))
        self.assertIsNone(workbook._session(("n", "60"), False))
        self.assertEqual(workbook._session(("n", "61"), False), date(1900, 3, 1))
        self.assertEqual(workbook._session(("n", "0"), True), date(1904, 1, 1))
        self.assertIsNone(workbook._session(("n", "45000.5"), False))
        for raw in ("NaN", "Infinity", "1e-9", "1e16", "1_000"):
            self.assertIsNone(workbook._number(raw, False))
        self.assertEqual(workbook._number("1e-8", False), Decimal("0.00000001"))
        self.assertIsNone(workbook._number("0.00001", True))

    def test_header_and_sheet_mismatch(self):
        bad = self.base / "headers.xlsx"
        sheets = synthetic._sheets(1)["STOCKWISE"]
        sheets["2025-2026"][0][3] = "Close"
        synthetic._write(bad, sheets)
        for path, role in ((bad, "STOCKWISE"), (self.path, "INDICES")):
            with self.assertRaises(ValueError):
                list(workbook.rows(path, role))

    def test_forbidden_zip_and_xml(self):
        for i, (part, content, expected) in enumerate((
            ("../unexpected.xml", b"", ValueError),
            ("xl/workbook.xml", b"<!DOCTYPE x><x/>", DTDForbidden),
            ("xl/_rels/workbook.xml.rels", b'<r><x TargetMode="External"/></r>', ValueError),
        )):
            bad = self.base / f"bad{i}.xlsx"
            with ZipFile(bad, "x") as target, ZipFile(self.path) as source:
                for name in source.namelist():
                    if name != part:
                        target.writestr(name, source.read(name))
                target.writestr(part, content)
            with self.assertRaises(expected):
                list(workbook.rows(bad, "STOCKWISE"))


if __name__ == "__main__":
    unittest.main()
