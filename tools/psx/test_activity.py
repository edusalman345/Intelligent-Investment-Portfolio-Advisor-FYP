"""Volume window invariants using only test sequences."""
from datetime import date, timedelta
import unittest

from activity import profile


class ActivityTests(unittest.TestCase):
    def test_gaps_and_splits(self):
        days = [date(2001, 1, 1) + timedelta(days=n) for n in range(120)]
        rows = [(day, 100 + n) for n, day in enumerate(days) if n != 71]
        result = profile(rows, days)
        self.assertEqual(result["train_end"], days[71])
        self.assertEqual(result["validation_end"], days[95])
        first = next(s for s in result["samples"] if s["split"] == "validation")
        self.assertEqual(first["trading_date"], days[71 + result["window"]])
        self.assertNotIn("close_z", first)
        with self.assertRaises(ValueError):
            profile(rows + [rows[0]], days)
        with self.assertRaises(ValueError):
            profile(rows, days[::-1])
