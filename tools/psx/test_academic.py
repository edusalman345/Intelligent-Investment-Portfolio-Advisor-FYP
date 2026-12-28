"""Synthetic tests only. Do not resolve private paths or contact external services."""
from datetime import date, timedelta
import os
from unittest import TestCase, mock

import academic
import market_model
from ogdc import eligible_day


class AcademicTests(TestCase):
    def test_explicit_development_authorization_only(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(ValueError):
                academic.authorize()
            os.environ["PSX_LOCAL_AUTH"] = "academic"
            academic.authorize()
            for key in ("CI", "NODE_ENV", "DATABASE_URL", "PGHOST"):
                with mock.patch.dict(os.environ, {key:"production"}), self.assertRaises(ValueError):
                    academic.authorize()

    def test_reject_partial_rows_and_missing_volume(self):
        row = dict(series_code="STOCKWISE", source_identifier="TEST", trading_date=date(2025,1,1),
                   reported_volume=1, structure_class="INCOMPLETE", reported_open=None,
                   reported_high=None, reported_low=None, reported_close=10)
        for field, value in (("reported_open", 1), ("reported_volume", None), ("reported_close",None)):
            def parse(files, observe):
                observe("STOCKWISE", {**row, field:value})
                raise AssertionError("Reconciliation did not stop")
            with mock.patch.object(academic.importer, "parse", parse), self.assertRaises(ValueError):
                academic.inspect({}, "")

    def test_dividend_window(self):
        self.assertFalse(eligible_day(date(2025,3,4)))
        self.assertFalse(eligible_day(date(2025,3,13)))
        self.assertTrue(eligible_day(date(2025,3,14)))
        self.assertFalse(eligible_day(date(2024,12,31)))

    def test_train_only_and_reject_wrong_partition(self):
        try:
            import sklearn
        except ImportError:
            self.skipTest("Install local benchmark dependencies for model fitting")
        first = date(2025,1,1)
        rows = [dict(asset_id="asset", resolution_id="mapping", trading_date=first+timedelta(days=i),
                     close_z=i%7, volume_z=i%11, volume_change=0.01, volume_direction="Stable",
                     anomaly=False, split="train" if i<70 else "validation" if i<85 else "test")
                for i in range(100)]
        profile = dict(samples=rows, version="test", window=10, eligible={"train":70,"validation":15,"test":15},
                       train_end=rows[69]["trading_date"], validation_end=rows[84]["trading_date"])
        result = market_model.evaluate(profile)
        self.assertEqual(result["library"], sklearn.__version__)
        rows[-1]["close_z"] = 500
        later = market_model.evaluate(profile)
        for name in ("train","validation"):
            self.assertEqual(result["partitions"][name], later["partitions"][name])
        rows[-1]["split"] = "train"
        with self.assertRaises(ValueError):
            market_model.evaluate(profile)
