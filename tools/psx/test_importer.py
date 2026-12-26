from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch
from uuid import UUID

import demo
import importer
from dbtest import connect


class ImportPipeline(unittest.TestCase):
    def test_no_external_paths_or_implicit_target(self):
        script = Path(importer.__file__)
        for args in (["import"], ["import", "--confirm-synthetic"], ["dry-run", "--path", "outside"]):
            env = {k: v for k, v in os.environ.items() if not k.startswith("PSX_TEST_")}
            env["DATABASE_URL"] = "must-never-log-this-sentinel"
            result = subprocess.run([sys.executable, script, *args], capture_output=True, env=env)
            self.assertNotEqual(result.returncode, 0)
            self.assertNotIn(b"must-never-log", result.stderr + result.stdout)
            self.assertNotIn(b"Traceback", result.stderr)
        with patch.dict(os.environ, PSX_TEST_PORT="5432"), patch("dbtest.psycopg.connect") as call:
            with self.assertRaises(ValueError):
                connect("importer")
            call.assert_not_called()

    def test_repeats_of_both_original_and_conflicting_values(self):
        with importer.inputs(1) as (files, _):
            original, _, conflict = list(importer.workbook.rows(files["STOCKWISE"], "STOCKWISE"))[2:5]
            rows = [dict(row, quality_flags=[]) for row in (original, conflict, conflict, original)]
            with patch.object(importer.workbook, "rows", return_value=rows):
                counts, _ = importer.parse({"STOCKWISE": files["STOCKWISE"]})
        self.assertEqual(counts["CONFLICTING_DUPLICATE"], 1)
        self.assertEqual(counts["EXACT_DUPLICATE"], 2)
        self.assertEqual([row["quality_flags"] for row in rows],
                         [[], ["CONFLICTING_DUPLICATE"], ["EXACT_DUPLICATE"], ["EXACT_DUPLICATE"]])

    def test_changed_fixture_refused_before_copy(self):
        with patch.object(importer, "INDEX", "0" * 64):
            with self.assertRaises(ValueError):
                importer.ingest("dry-run", 1)

    def test_copy_recovery_concurrency_revisions_and_rollback(self):
        expected = {"TOTAL": 14, "VALID": 8, "RANGE_FAILURE": 1, "NONPOSITIVE": 1,
                    "INCOMPLETE": 2, "INVALID": 2, "EXACT_DUPLICATE": 1, "CONFLICTING_DUPLICATE": 1}
        self.assertEqual(demo.cli("inspect")["sheets"]["STOCKWISE"], {"2021-2024": 9, "2025-2026": 3})
        self.assertEqual(demo.cli("stage"), expected)
        with patch.object(importer, "verify", side_effect=InterruptedError):
            with self.assertRaises(InterruptedError):
                importer.ingest("import", 1)
        with connect() as owner:
            for table in ("dataset_releases", "dataset_files", "historical_observations"):
                self.assertEqual(owner.execute(f"SELECT count(*) FROM psx_private.{table}").fetchone()[0], 0)
        with ThreadPoolExecutor(max_workers=3) as workers:
            results = list(workers.map(lambda _: importer.ingest("import", 1), range(3)))
        self.assertEqual(results, [results[0]] * 3)
        self.assertEqual(results[0]["counts"], expected)
        self.assertEqual(results[0], demo.cli("verify"))
        first = UUID(results[0]["release"])
        with connect("importer") as c:
            self.assertEqual(c.execute("""
                SELECT count(*),count(*) FILTER (WHERE 'DUPLICATE'=ANY(quality_flags)),
                       count(*) FILTER (WHERE 'EXACT_DUPLICATE'=ANY(quality_flags)),
                       count(*) FILTER (WHERE 'CONFLICTING_DUPLICATE'=ANY(quality_flags))
                FROM psx_private.historical_observations WHERE release_id=%s
            """, (first,)).fetchone(), (14, 3, 1, 1))
        with connect("reader") as reader:
            def visible():
                return reader.execute("""
                    SELECT release_id,count(*),count(canonical_bar_id)
                    FROM psx_private.history GROUP BY release_id
                """).fetchall()
            self.assertEqual(visible(), [])
            for i in (1, 2):
                rid = UUID(demo.cli("import", "--revision", i)["release"])
                demo.review(rid)
                self.assertEqual(demo.cli("promote", "--target", rid), {"promoted": 1})
                if i == 1:
                    self.assertEqual(visible(), [])
                    demo.cli("activate", "--target", first)
                else:
                    self.assertNotEqual(rid, first)
                    self.assertEqual(visible(), [(first, 5, 1)])
                    demo.cli("activate", "--target", rid, "--expected", first)
                self.assertEqual(visible(), [(rid, 5, 1)])
                with reader.transaction():
                    reader.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
                    self.assertEqual(visible(), [])
            demo.cli("rollback", "--target", first, "--expected", rid)
            self.assertEqual(visible(), [(first, 5, 1)])
            demo.cli("rollback", "--expected", first)
            self.assertEqual(visible(), [])
