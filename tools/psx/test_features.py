"""Fabricated rows only. No official intake or database connection."""

from copy import deepcopy
from datetime import date, timedelta
from decimal import Decimal
import unittest

from features import prepare

DAYS = tuple(date(2024, 1, 1) + timedelta(days=n) for n in range(30))


def observations():
    return [
        dict(series_code="STOCKWISE", source_identifier="EXAMPLE", trading_date=day,
             release_id="fixture", asset_id="stock", resolution_id="one", selected=True,
             ml_eligible=True, corporate_actions_reviewed=True, close_verified=True,
             volume_verified=True, reported_low=Decimal(1), reported_high=Decimal(500),
             reported_close=Decimal(100), reported_volume=Decimal(500),
             structure_class="VALID", quality_flags=[])
        for day in DAYS
    ]


def run(rows):
    return prepare(rows, release_id="fixture", sessions=DAYS,
                   train_end=DAYS[14], validation_end=DAYS[19])


class FeaturesTest(unittest.TestCase):
    def test_prior_baselines_and_chronological_splits(self):
        rows = observations()
        rows[20].update(reported_close=Decimal(200), reported_volume=Decimal(5000))
        report = run(reversed(rows))
        self.assertEqual(report["evaluated"], {"train": 6, "validation": 5, "test": 10})
        spike = report["samples"][11]
        self.assertEqual(spike["trading_date"], DAYS[20])
        self.assertEqual(spike["split"], "test")
        self.assertTrue(spike["anomaly"])
        self.assertEqual(spike["close_baseline"], 100)
        self.assertEqual(spike["volume_baseline"], 500)
        self.assertEqual(spike["volume_direction"], "Increasing")
        for row in rows[21:]:
            row.update(reported_close=Decimal(350), reported_volume=Decimal(4))
        self.assertEqual(run(rows)["samples"][:12], report["samples"][:12])

    def test_no_implicit_authorization(self):
        for field in ("asset_id", "resolution_id", "selected", "ml_eligible",
                      "corporate_actions_reviewed", "volume_verified", "close_verified"):
            rows = observations()
            for row in rows:
                del row[field]
            report = run(rows)
            self.assertEqual(report["samples"], [], field)
            self.assertEqual(sum(report["excluded"].values()), 30)
        rows = observations()
        for row in rows:
            row.update(series_code="KSE100")
        self.assertEqual(run(rows)["excluded"], {"non_equity_series": 30})

    def test_open_excluded_and_source_unchanged(self):
        rows = observations()
        rows[5]["reported_open"] = Decimal("400")
        rows[10].update(structure_class="INCOMPLETE",
                        quality_flags=["MISSING_OPEN", "POSITIVE_VOLUME_INCOMPLETE"])
        original = deepcopy(rows)
        self.assertEqual(run(rows)["samples"], run(observations())["samples"])
        self.assertEqual(rows, original)

    def test_range_failure_does_not_override_sql_selection(self):
        rows = observations()
        rows[5].update(structure_class="RANGE_FAILURE", quality_flags=["OPEN_OUTSIDE_RANGE"])
        self.assertEqual(run(rows)["excluded"], {"quality_flags": 1})
        rows[5]["selected"] = False
        self.assertEqual(run(rows)["excluded"], {"unresolved_identity": 1})

    def test_invalid_observations_and_missing_sessions_break_history(self):
        rows = observations()
        rows[1].update(reported_volume=Decimal(0), quality_flags=["ZERO_VOLUME"])
        rows[2].update(reported_volume=None, quality_flags=["MISSING_VOLUME"])
        rows[3].update(reported_high=Decimal(2), quality_flags=["CLOSE_OUTSIDE_RANGE"])
        rows[4].update(quality_flags=["UNKNOWN"])
        rows[5].update(trading_date=None)
        rows.append(rows[6].copy())
        del rows[7]
        report = run(rows)
        self.assertEqual(report["excluded"]["duplicate_key"], 2)
        self.assertEqual(report["flags"]["ZERO_VOLUME"], 1)
        self.assertEqual(report["absent_sessions"], 2)
        self.assertEqual(report["samples"][0]["trading_date"], DAYS[17])
        self.assertEqual(sum(report["excluded"].values()) + sum(report["eligible"].values()), 30)

    def test_identity_breaks_and_bad_boundaries(self):
        rows = observations()
        for row in rows[14:]:
            row["resolution_id"] = "two"
        self.assertEqual(run(rows)["samples"][5]["trading_date"], DAYS[23])
        for field in ("source_identifier", "release_id"):
            mixed = observations()
            mixed[1][field] = "other"
            with self.assertRaises(ValueError):
                run(mixed)
        with self.assertRaises(ValueError):
            prepare(rows, release_id="fixture", sessions=DAYS,
                    train_end=DAYS[20], validation_end=DAYS[19])
