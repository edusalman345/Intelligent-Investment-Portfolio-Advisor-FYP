"""Identity, discovery, display and financial use are separate decisions."""
import unittest
from uuid import uuid4

from psycopg import errors

import test_integrity


class InstrumentLifecycle(unittest.TestCase):
    DISCOVER = "SELECT psx_private.approve_discovery(%s,%s)"
    LIST = """SELECT source_identifier,portfolio_eligible,quote_provider_eligible
              FROM psx_private.discoverable WHERE release_id=%s"""

    def setUp(self):
        # Reuse the synthetic release builder and its rollback-only connection.
        self.case = test_integrity.DatabaseIntegrity()
        self.addCleanup(self.case.doCleanups)
        self.case.setUp()

    def test_identity_only_cannot_activate_or_enter_financial_paths(self):
        c = self.case
        c.reject("""INSERT INTO public.assets(symbol,name,exchange,currency)
                    VALUES (%s,'Late active seed','PSX','PKR')
                    ON CONFLICT (symbol,exchange) DO NOTHING""", c.token,
                 reason=errors.CheckViolation)
        c.reject("UPDATE public.assets SET is_active=true WHERE id=%s", c.asset,
                 reason=errors.CheckViolation)
        c.reject("UPDATE public.assets SET exchange='US' WHERE id=%s", c.asset,
                 reason=errors.RaiseException)
        c.reject("UPDATE public.assets SET currency='USD' WHERE id=%s", c.asset,
                 reason=errors.CheckViolation)
        c.reject("UPDATE public.assets SET symbol='KSEALL' WHERE id=%s", c.asset,
                 reason=errors.CheckViolation)
        c.reject("""INSERT INTO public.assets(symbol,name,exchange,currency,is_active)
                    VALUES (%s,'Alias',' psx ','PKR',false)""", c.token, reason=errors.CheckViolation)
        # Before-row guards must reject these before any foreign key checks.
        for query in (
            "INSERT INTO public.holdings(asset_id,portfolio_id,quantity,average_cost) VALUES (%s,%s,1,1)",
            "INSERT INTO public.watchlist_items(asset_id,watchlist_id) VALUES (%s,%s)",
            """INSERT INTO public.transactions(asset_id,portfolio_id,transaction_type,quantity,price,
                   occurred_at,idempotency_key,request_fingerprint)
               VALUES (%s,%s,'BUY',1,5,now(),gen_random_uuid(),'synthetic')""",
            """INSERT INTO public.market_quotes(asset_id,source_id,price,currency,as_of)
               VALUES (%s,%s,5,'PKR',now())""",
            """INSERT INTO public.market_price_bars(asset_id,source_id,bar_time,open,high,low,close)
               VALUES (%s,%s,now(),5,6,4,5)""",
        ):
            with self.subTest(query=query):
                c.reject(query, c.asset, uuid4(), reason=errors.RaiseException)

    def test_discovery_is_opt_in_per_resolution_and_revocable(self):
        c = self.case
        first = c.approved()
        c.one(c.SWITCH, first, None)
        self.assertEqual(len(c.visible(first)), 2)
        c.role("psx_reader")
        self.assertEqual(c.db.execute(self.LIST, (first,)).fetchall(), [])
        second = c.reconciled()
        c.map_and_review(second, candles=False)
        resolution = c.one("SELECT id FROM psx_private.instrument_resolutions WHERE release_id=%s", second)
        c.reject(self.DISCOVER, uuid4(), "synthetic")
        c.reject(self.DISCOVER, resolution, "  ")
        for role in ("psx_app", "psx_reader", "psx_importer"):
            c.role(role)
            c.reject(self.DISCOVER, resolution, "synthetic", reason=errors.InsufficientPrivilege)
            if role != "psx_reader":
                c.reject(self.LIST, second, reason=errors.InsufficientPrivilege)
        c.role("psx_reviewer")
        c.one(self.DISCOVER, resolution, "synthetic discovery")
        c.reject(self.DISCOVER, resolution, "duplicate")
        c.role("psx_reader")
        self.assertEqual(c.db.execute(self.LIST, (second,)).fetchall(), [])
        c.role("psx_reviewer")
        c.one(c.APPROVE, second)
        self.assertEqual(c.one(c.PROMOTE, second), 0)
        c.one(c.SWITCH, second, first)
        c.role("psx_app")
        c.reject("SELECT * FROM psx_private.archive", reason=errors.InsufficientPrivilege)
        c.role("psx_reader")
        rows = c.db.execute("SELECT symbol,synthetic,close,volume FROM psx_private.archive").fetchall()
        self.assertEqual(len(rows), 2)
        self.assertTrue(all(symbol == c.token and fixture is True and close > 0 and volume > 0
                            for symbol, fixture, close, volume in rows))
        self.assertEqual(c.db.execute(self.LIST, (second,)).fetchall(), [(c.token, False, False)])
        c.role("psx_reviewer")
        c.one("SELECT psx_private.revoke_release(%s)", second)
        c.role("psx_reader")
        self.assertEqual(c.db.execute(self.LIST, (second,)).fetchall(), [])
        self.assertEqual(c.db.execute("SELECT * FROM psx_private.archive").fetchall(), [])
        c.role()
        c.reject("DELETE FROM psx_private.discovery_approvals WHERE resolution_id=%s", resolution)

    def test_report_requires_discovery_on_exact_observation_date(self):
        c = self.case
        rid = c.reconciled()
        c.one(c.MAP, rid, c.token, "2024-01-01", "2025-01-01", c.asset)
        c.map_and_review(rid, start="2025-01-01", candles=False)
        c.one(c.REVIEW, rid, "CLOSE", "2024-01-01", "2025-01-01", "OFFICIAL_CLOSE")
        mapping = c.one("""SELECT id FROM psx_private.instrument_resolutions
                           WHERE release_id=%s AND valid_from='2025-01-01'""", rid)
        c.one(self.DISCOVER, mapping, "test")
        c.one(c.APPROVE, rid)
        c.one(c.SWITCH, rid, None)
        self.assertEqual(len(c.visible(rid)), 2)
        c.role()
        c.db.execute("""INSERT INTO psx_private.market_reports VALUES
            (%s,%s,jsonb_build_object('asOf','2024-01-03'))""", (rid,c.asset))
        c.role("psx_reader")
        query = "SELECT count(*) FROM psx_private.current_reports WHERE asset_id=%s"
        self.assertEqual(c.one(query, c.asset), 0)
        c.role()
        c.db.execute("""UPDATE psx_private.market_reports SET report=jsonb_build_object('asOf','2025-01-03')
                        WHERE release_id=%s""", (rid,))
        c.role("psx_reader")
        self.assertEqual(c.one(query, c.asset), 1)
        c.role("psx_reviewer")
        c.one("SELECT psx_private.revoke_release(%s)", rid)
        c.role("psx_reader")
        self.assertEqual(c.one(query, c.asset), 0)

    def test_expired_display_rights_remove_discovery(self):
        c = self.case
        release = c.reconciled()
        c.map_and_review(release)
        resolution = c.one("SELECT id FROM psx_private.instrument_resolutions WHERE release_id=%s", release)
        c.one(self.DISCOVER, resolution, "synthetic discovery")
        c.one("SELECT psx_private.approve(%s,'synthetic',clock_timestamp()+interval '1 second')", release)
        c.one(c.SWITCH, release, None)
        c.role("psx_reader")
        self.assertEqual(len(c.db.execute(self.LIST, (release,)).fetchall()), 1)
        c.db.execute("SELECT pg_sleep(1.01)")
        self.assertEqual(c.db.execute(self.LIST, (release,)).fetchall(), [])
