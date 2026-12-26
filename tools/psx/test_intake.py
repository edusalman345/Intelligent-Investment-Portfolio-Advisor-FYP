"""Only generated files in test-owned directories, never a caller's path."""
from dataclasses import replace
from datetime import timedelta
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import intake
import synthetic


class Intake(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.policy = intake._fixture(self.root)
        synthetic.generate(self.root)

    def test_aggregate_only_dry_run(self):
        with patch("importer.connect") as db:
            result = intake.dry_run("synthetic")
            db.assert_not_called()
        self.assertEqual(result["observations"], {"STOCKWISE": 12, "INDICES": 2})
        self.assertEqual(result["stock_identifiers"], 7)
        self.assertEqual(result["stock_duplicate_keys"], 1)
        self.assertEqual(result["trading_dates"], 4)
        self.assertFalse(result["aligned_sessions"])
        self.assertEqual(result["stock_volume"]["INCOMPLETE_positive"], 1)
        self.assertEqual(result["classes"]["CONFLICTING_DUPLICATE"], 1)
        self.assertEqual(result["classes"]["EXACT_DUPLICATE"], 1)
        text = json.dumps(result)
        for hidden in ("SYN1", "2024-01-02", "stock.xlsx", self.policy.permission,
                       self.policy.files[0].sha256, "cell_metadata"):
            self.assertNotIn(hidden, text)

    def test_no_official_or_persistent_cli(self):
        with patch("intake.tempfile.TemporaryDirectory") as folder:
            with self.assertRaises(PermissionError):
                intake.dry_run("official")
            folder.assert_not_called()
        for args in (["dry-run", "official"], ["import", "synthetic"],
                     ["dry-run", "synthetic", "--path", "sensitive-sentinel"],
                     ["dry-run", "official", "--confirm-synthetic"]):
            result = subprocess.run([sys.executable, intake.__file__, *args],
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(result.stdout, "")
            self.assertEqual(result.stderr.strip(), "Intake denied or validation failed.")

    def test_rejects_ambient_database_and_production(self):
        for key in ("DATABASE_URL", "TEST_DATABASE_URL", "PGSERVICE", "PGHOST", "NODE_ENV"):
            with patch.dict(os.environ, {key: "production"}), patch("synthetic.generate") as generate:
                with self.assertRaises(PermissionError):
                    intake.dry_run("synthetic")
                generate.assert_not_called()

    def test_approval_and_path_checks_precede_file_access(self):
        p = self.policy
        stock, index = p.files
        with patch("intake._snapshot") as read:
            for request in (
                replace(p, permission=""), replace(p, permission="unverified"),
                replace(p, purpose="import"), replace(p, root=self.root.parent),
                replace(p, files=(stock,)), replace(p, files=(index, index)),
                replace(p, files=(replace(stock, name="../stock.xlsx"), index)),
                replace(p, files=(replace(stock, name=index.name), index)),
                replace(p, files=(replace(stock, sha256="0" * 64), index)),
            ):
                with self.assertRaises(PermissionError):
                    intake._inspect(request, p)
            expired = replace(p, expires=p.expires - timedelta(days=1))
            with self.assertRaises(PermissionError):
                intake._inspect(expired, expired)
            read.assert_not_called()

    def test_changed_bytes_rejected_before_parse(self):
        (self.root / "stock.xlsx").write_bytes((self.root / "indices.xlsx").read_bytes())
        with patch("importer.parse") as parse, self.assertRaises(PermissionError):
            intake._inspect(self.policy, self.policy)
        parse.assert_not_called()

    def test_unexpected_entry_or_hard_link(self):
        with tempfile.TemporaryDirectory(dir=self.root):
            with self.assertRaises(PermissionError):
                intake._inspect(self.policy, self.policy)
        with tempfile.TemporaryDirectory(dir=self.root.parent) as other:
            os.link(self.root / "stock.xlsx", Path(other) / "alias")
            with self.assertRaises(PermissionError):
                intake._inspect(self.policy, self.policy)
