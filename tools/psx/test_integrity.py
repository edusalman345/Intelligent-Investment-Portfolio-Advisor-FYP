"""PostgreSQL integration tests against the disposable, role-provisioned C.1 cluster."""

import unittest
from uuid import uuid4

from psycopg import errors, sql
from psycopg.types.json import Jsonb

from dbtest import connect


class DatabaseIntegrity(unittest.TestCase):
    def setUp(self):
        self.db = self.enterContext(connect())
        # Even tests that activate or revoke a release leave the test database intact.
        self.enterContext(self.db.transaction(force_rollback=True))
        active = self.db.execute(
            "SELECT source_id FROM psx_private.dataset_releases WHERE state='ACTIVE'"
        ).fetchone()
        if active:
            self.one("SELECT psx_private.switch_release(NULL,%s)", active[0])
        self.token = "SYN" + uuid4().hex[:7].upper()
        self.asset = self.one(
            """INSERT INTO public.assets
                  (symbol,name,exchange,currency,is_active,provider_identifiers)
               VALUES (%s,'Synthetic security','PSX','PKR',false,%s) RETURNING id""",
            self.token, Jsonb({"psx": self.token}),
        )

    def role(self, name=None):
        if name is None:
            self.db.execute("RESET ROLE")
        else:
            self.db.execute(sql.SQL("SET LOCAL ROLE {}").format(sql.Identifier(name)))

    def one(self, query, *args):
        return self.db.execute(query, args).fetchone()[0]

    def reject(self, query, *args, reason=(errors.RaiseException, errors.CheckViolation,
                                          errors.UniqueViolation, errors.ForeignKeyViolation)):
        # Savepoint keeps the outer transaction usable and checks the actual class
        # of failure. Bad SQL and missing fixtures must fail the test.
        with self.assertRaises(reason), self.db.transaction():
            self.db.execute(query, args)

    def start(self):
        self.role("psx_importer")
        return self.one("SELECT psx_private.start_import(%s)", uuid4().hex * 2)

    def manifest(self, release, role="STOCKWISE", run_for=None, count=2):
        return self.one(
            """INSERT INTO psx_private.dataset_files
                   (id,release_id,file_role,original_filename,sha256,size_bytes,
                    sheet_manifest,observation_count,ingestion_run_id)
               SELECT gen_random_uuid(),%s,%s,%s,%s,100,'{}',%s,run_id
                 FROM psx_private.dataset_releases WHERE source_id=%s RETURNING id""",
            release, role, "stock.xlsx" if role == "STOCKWISE" else "indices.xlsx",
            uuid4().hex * 2, count, run_for or release,
        )

    def observation(self, release, file_id, sheet, session="2025-01-03", row=2,
                    open_price="12", volume=10):
        stock = sheet.startswith("20")
        complete = open_price is not None
        self.db.execute(
            """INSERT INTO psx_private.historical_observations
                   (release_id,file_id,worksheet_name,source_row,series_code,
                    source_identifier,identifier_cell_type,trading_date,reported_open,
                    reported_high,reported_low,reported_close,reported_volume,reported_value,
                    cell_metadata,structure_class,quality_flags)
               VALUES (%s,%s,%s,%s,%s,%s,'TEXT',%s,%s,%s,%s,13,%s,%s,'{}',%s,%s)""",
            (release, file_id, sheet, row, "STOCKWISE" if stock else sheet,
             self.token if stock else sheet, session, open_price, 14 if complete else None,
             11 if complete else None, volume, None if stock else "100.50",
             "VALID" if complete else "INCOMPLETE",
             [] if complete else ["MISSING_OPEN", "MISSING_HIGH", "MISSING_LOW"]),
        )

    def reconciled(self, early_volume=10, duplicate=False):
        release = self.start()
        stock = self.manifest(release, count=2 + int(duplicate))
        indices = self.manifest(release, "INDICES")
        self.observation(release, stock, "2021-2024", "2024-01-03",
                         open_price=None, volume=early_volume)
        self.observation(release, stock, "2025-2026")
        if duplicate:
            self.observation(release, stock, "2025-2026", row=3)
        for sheet in ("KSE100", "KSEALL"):
            self.observation(release, indices, sheet)
        counts = self.one("SELECT psx_private.reconcile(%s)", release)
        self.assertEqual((counts["TOTAL"], counts["VALID"], counts["INCOMPLETE"]),
                         (4 + int(duplicate), 3 + int(duplicate), 1))
        self.role("psx_reviewer")
        return release

    MAP = """SELECT psx_private.map_asset(
                 %s,'STOCKWISE',%s,%s,%s,%s,'synthetic identity evidence')"""
    REVIEW = """SELECT psx_private.review_field(
                    %s,'STOCKWISE',%s,%s,%s,%s,'synthetic field evidence')"""
    APPROVE = """SELECT psx_private.approve(
                     %s,'synthetic local rights',clock_timestamp()+interval '10 minutes')"""
    SWITCH = "SELECT psx_private.switch_release(%s,%s)"
    PROMOTE = "SELECT psx_private.promote(%s)"

    def map_and_review(self, release, start="2024-01-01", candles=True):
        self.one(self.MAP, release, self.token, start, None, self.asset)
        fields = {"CLOSE": "OFFICIAL_CLOSE", "VOLUME": "SHARES"}
        if candles:
            fields.update(OPEN="FIRST_TRADE", HIGH="HIGH", LOW="LOW")
        for field, meaning in fields.items():
            self.one(self.REVIEW, release, field, start, None, meaning)

    def approved(self):
        release = self.reconciled()
        self.map_and_review(release)
        self.one(self.APPROVE, release)
        self.assertEqual(self.one(self.PROMOTE, release), 1)
        return release

    def visible(self, release):
        self.role("psx_reader")
        rows = self.db.execute(
            """SELECT close, volume, canonical_bar_id FROM psx_private.history
                 WHERE release_id=%s ORDER BY trading_date""", (release,)
        ).fetchall()
        self.role("psx_reviewer")
        return rows

    def test_cross_release_keys_provenance_and_unreconciled_activation(self):
        first, second = self.start(), self.start()
        with self.assertRaises((errors.ForeignKeyViolation, errors.RaiseException)), self.db.transaction():
            self.manifest(second, run_for=first)
        file_id = self.manifest(first)
        with self.assertRaises((errors.ForeignKeyViolation, errors.RaiseException)), self.db.transaction():
            self.observation(second, file_id, "2025-2026")
        for value in ("12.000000001", "NaN", "Infinity"):
            with self.subTest(value=value), self.assertRaises(errors.CheckViolation), self.db.transaction():
                self.observation(first, file_id, "2025-2026", open_price=value)
        self.observation(first, file_id, "2025-2026")
        with self.assertRaises(errors.UniqueViolation), self.db.transaction():
            self.observation(first, file_id, "2025-2026")
        self.reject("SELECT psx_private.reconcile(%s)", first)
        self.reject(self.SWITCH, first, None, reason=errors.InsufficientPrivilege)
        self.role("psx_reviewer")
        self.reject(self.APPROVE, first)
        self.reject(self.SWITCH, first, None)

    def test_effective_intervals_and_conflicting_reviews(self):
        release = self.reconciled()
        self.reject(self.MAP, release, "WRONG_TOKEN", "2024-01-01", None, self.asset)
        self.map_and_review(release, start="2025-01-01")
        self.reject(self.MAP, release, self.token, "2024-01-01", "2025-01-02", self.asset)
        self.reject(self.REVIEW, release, "CLOSE", "2025-01-02", None, "OFFICIAL_CLOSE")
        self.one(self.APPROVE, release)
        self.one(self.PROMOTE, release)
        self.one(self.SWITCH, release, None)
        rows = self.visible(release)
        self.assertEqual(len(rows), 1)
        self.assertIsNotNone(rows[0][2])

    def test_close_approval_alone_cannot_create_bars(self):
        release = self.reconciled()
        self.one(self.MAP, release, self.token, "2024-01-01", None, self.asset)
        self.reject(self.APPROVE, release)
        self.one(self.REVIEW, release, "CLOSE", "2024-01-01", None, "OFFICIAL_CLOSE")
        self.one(self.APPROVE, release)
        self.assertEqual(self.one(self.PROMOTE, release), 0)
        self.assertEqual(self.visible(release), [])
        self.one(self.SWITCH, release, None)
        self.assertEqual(self.visible(release), [(13, None, None), (13, None, None)])
        self.assertEqual(self.one(
            "SELECT count(*) FROM psx_private.historical_observations "
            "WHERE release_id=%s AND selected AND canonical_bar_id IS NOT NULL", release
        ), 0)

    def test_inactive_close_policy_and_missingness(self):
        release = self.reconciled(early_volume=0)
        self.map_and_review(release)
        self.assertEqual(self.one(
            """SELECT count(*) FROM psx_private.historical_observations
                 WHERE release_id=%s AND reported_open IS NULL AND reported_close=13
                   AND reported_volume=0""", release
        ), 1)
        self.one(self.APPROVE, release)
        self.assertEqual(self.one(self.PROMOTE, release), 1)
        self.one(self.SWITCH, release, None)
        self.assertEqual([row[0] for row in self.visible(release) if row[0] is not None], [13])

    def test_roles_expose_only_reviewed_data_and_preserve_us_market(self):
        # Test actual login identities separately from synthetic transitions, which
        # share one transaction so they can always be rolled back.
        with connect("app") as app:
            self.assertFalse(app.execute(
                """SELECT EXISTS (
                     SELECT FROM pg_roles r
                     WHERE pg_has_role(session_user,r.oid,'MEMBER') AND
                       (r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR
                        r.rolname IN ('psx_importer','psx_reader','psx_reviewer') OR
                        r.oid IN (SELECT relowner FROM pg_class
                                  WHERE relnamespace IN ('public'::regnamespace,
                                                         'psx_private'::regnamespace))))"""
            ).fetchone()[0])
        release = self.approved()
        self.reject("UPDATE psx_private.dataset_releases SET state='ACTIVE' WHERE source_id=%s",
                    release, reason=errors.InsufficientPrivilege)
        self.one(self.SWITCH, release, None)
        self.assertEqual(len(self.visible(release)), 2)
        self.role("psx_reader")
        self.reject("SELECT * FROM psx_private.historical_observations", reason=errors.InsufficientPrivilege)
        self.reject(self.SWITCH, None, release, reason=errors.InsufficientPrivilege)
        self.role()
        us_asset = self.one(
            """INSERT INTO public.assets(symbol,name,exchange,currency)
               VALUES (%s,'Synthetic USD','US','USD') RETURNING id""", self.token
        )
        us_source = self.one(
            "INSERT INTO public.data_sources(name,source_type) VALUES (%s,'MARKET') RETURNING id",
            self.token,
        )
        bar = self.one(
            """INSERT INTO public.market_price_bars(asset_id,source_id,bar_time,open,high,low,close)
               VALUES (%s,%s,'2025-01-03 00:00Z',12,14,11,13) RETURNING id""", us_asset, us_source
        )
        self.assertFalse(self.one("SELECT is_enabled FROM public.data_sources WHERE id=%s", release))
        self.assertEqual(self.one("SELECT count(*) FROM public.market_price_bars WHERE source_id=%s", release), 1)
        self.assertEqual(self.one("SELECT count(*) FROM public.market_quotes WHERE source_id=%s", release), 0)
        run = self.one("SELECT id FROM public.ingestion_runs WHERE source_id=%s", release)
        issues = "SELECT count(*) FROM public.data_quality_issues WHERE ingestion_run_id=%s"
        self.assertGreater(self.one(issues, run), 0)
        self.role("psx_app")
        self.assertEqual(self.one("SELECT count(*) FROM public.ingestion_runs WHERE id=%s", run), 0)
        self.assertEqual(self.one(issues, run), 0)
        self.reject("SELECT * FROM psx_private.history", reason=errors.InsufficientPrivilege)
        self.assertEqual(self.one("SELECT close FROM public.market_price_bars WHERE id=%s", bar), 13)
        self.assertEqual(self.one("SELECT currency FROM public.assets WHERE id=%s", us_asset), "USD")
        self.assertEqual(self.one("SELECT count(*) FROM public.assets WHERE id=%s", self.asset), 0)
        self.assertEqual(self.one("SELECT count(*) FROM public.market_price_bars WHERE source_id=%s", release), 0)
        self.assertEqual(self.one("SELECT count(*) FROM public.data_sources WHERE id=%s", release), 0)
        self.assertEqual(self.db.execute(
            "UPDATE public.data_sources SET is_enabled=true WHERE id=%s", (release,)
        ).rowcount, 0)
        self.assertEqual(self.db.execute(
            "UPDATE public.assets SET is_active=true WHERE id=%s", (self.asset,)
        ).rowcount, 0)
        self.reject(
            """INSERT INTO public.market_quotes(asset_id,source_id,price,currency,as_of)
               VALUES (%s,%s,1,'PKR',now())""", self.asset, release,
            reason=(errors.InsufficientPrivilege, errors.RaiseException),
        )

    def test_frozen_data_and_canonical_identity(self):
        release = self.reconciled()
        self.map_and_review(release)
        self.one(self.APPROVE, release)
        self.role()
        # Same values and date, but wrong asset and unrelated source. Try first
        # linkage, before the immutable post-promotion guard can mask a bad FK.
        wrong_id = self.one(
            """WITH a AS (
                   INSERT INTO public.assets(symbol,name,exchange) VALUES (%s,'Other','US') RETURNING id
               ), s AS (
                   INSERT INTO public.data_sources(name,source_type) VALUES (%s,'MARKET') RETURNING id
               )
               INSERT INTO public.market_price_bars(asset_id,source_id,bar_time,open,high,low,close,volume)
               SELECT a.id,s.id,'2025-01-03 00:00Z',12,14,11,13,10 FROM a,s RETURNING id""",
            self.token, self.token,
        )
        self.reject(
            """UPDATE psx_private.historical_observations SET canonical_bar_id=%s
               WHERE release_id=%s AND selected AND structure_class='VALID'""", wrong_id, release,
        )
        self.role("psx_reviewer")
        self.assertEqual(self.one(self.PROMOTE, release), 1)
        self.assertEqual(self.one(self.PROMOTE, release), 0)
        self.role()
        self.reject("UPDATE psx_private.dataset_files SET size_bytes=1 WHERE release_id=%s", release)
        self.reject("UPDATE psx_private.dataset_releases SET fingerprint=%s WHERE source_id=%s",
                    uuid4().hex * 2, release)
        self.reject("UPDATE psx_private.historical_observations SET reported_close=12 WHERE release_id=%s", release)
        self.reject("UPDATE public.market_price_bars SET close=12 WHERE source_id=%s", release)
        self.reject("UPDATE public.data_sources SET is_enabled=true WHERE id=%s", release)
        self.reject("UPDATE public.assets SET is_active=true WHERE id=%s", self.asset)
        linked = self.db.execute(
            """SELECT b.asset_id=o.asset_id AND b.source_id=o.release_id AND b.interval='1d'
                      AND b.bar_time=o.trading_date::timestamp AT TIME ZONE 'UTC'
                      AND (b.open,b.high,b.low,b.close,b.volume) IS NOT DISTINCT FROM
                          (o.reported_open,o.reported_high,o.reported_low,o.reported_close,o.reported_volume)
                 FROM psx_private.historical_observations o
                 JOIN public.market_price_bars b ON b.id=o.canonical_bar_id
                WHERE o.release_id=%s""", (release,)
        ).fetchall()
        self.assertEqual(linked, [(True,)])

    def test_release_switch_compare_and_swap_rollback_revocation_and_zero_active(self):
        first, second = self.approved(), self.approved()
        self.one(self.SWITCH, first, None)
        self.reject(self.SWITCH, second, None)
        self.assertEqual(len(self.visible(first)), 2)
        self.one(self.SWITCH, second, first)
        self.assertEqual(self.visible(first), [])
        self.assertEqual(len(self.visible(second)), 2)
        self.one(self.SWITCH, first, second)
        self.assertEqual(self.visible(second), [])
        self.assertEqual(len(self.visible(first)), 2)
        self.one("SELECT psx_private.revoke_release(%s)", first)
        self.assertEqual(self.visible(first), [])
        self.reject(self.SWITCH, first, None)
        self.one(self.SWITCH, second, None)
        self.one(self.SWITCH, None, second)
        self.assertEqual(self.visible(second), [])

    def test_expiry_stops_reads_even_before_retirement(self):
        release = self.reconciled()
        self.map_and_review(release)
        self.reject("SELECT psx_private.approve(%s,'synthetic',clock_timestamp()-interval '1 day')", release)
        self.one("SELECT psx_private.approve(%s,'synthetic',clock_timestamp()+interval '1 second')", release)
        self.one(self.PROMOTE, release)
        self.one(self.SWITCH, release, None)
        self.assertEqual(len(self.visible(release)), 2)
        self.db.execute("SELECT pg_sleep(1.01)")
        self.assertEqual(self.visible(release), [])
        self.assertEqual(self.one(
            "SELECT state FROM psx_private.dataset_releases WHERE source_id=%s", release
        ), "ACTIVE")
        self.one(self.SWITCH, None, release)
        self.reject(self.SWITCH, release, None)

    def test_index_method_and_analytical_entitlements_are_independent(self):
        release = self.reconciled()
        self.role()
        self.db.execute(
            """INSERT INTO public.assets(symbol,name,asset_type,exchange,currency,is_active)
               VALUES ('KSE100','Synthetic benchmark','INDEX','PSX','PKR',false)
               ON CONFLICT (symbol,exchange) DO NOTHING"""
        )
        asset = self.one("SELECT id FROM public.assets WHERE symbol='KSE100' AND exchange='PSX'")
        self.role("psx_reviewer")
        self.reject(
            "SELECT psx_private.map_asset(%s,'KSE100','KSEALL','2024-01-01',NULL,%s,'wrong')",
            release, asset,
        )
        self.one(
            "SELECT psx_private.map_asset(%s,'KSE100','KSE100','2024-01-01',NULL,%s,'synthetic')",
            release, asset,
        )
        review = "SELECT psx_private.review_field(%s,'KSE100',%s,'2024-01-01',NULL,%s,'synthetic')"
        self.one(review, release, "CLOSE", "OFFICIAL_CLOSE")
        self.reject(self.APPROVE, release)
        self.one(review, release, "INDEX_METHOD", "POINTS")
        self.one(self.APPROVE, release)
        self.one(self.SWITCH, release, None)
        self.role("psx_reader")
        self.assertEqual(self.db.execute(
            """SELECT series_code, close, volume, valuation_eligible, returns_eligible,
                      risk_eligible, ml_eligible
                 FROM psx_private.history WHERE release_id=%s""", (release,)
        ).fetchall(), [("KSE100", 13, None, False, False, False, False)])

    def test_selection_integrity_even_for_identical_duplicate_rows(self):
        release = self.reconciled(duplicate=True)
        self.map_and_review(release)
        resolution = self.one(
            "SELECT id FROM psx_private.instrument_resolutions WHERE release_id=%s", release
        )
        self.role()
        choose = """UPDATE psx_private.historical_observations
                       SET selected=true,resolution_id=%s,asset_id=%s
                     WHERE release_id=%s AND worksheet_name='2025-2026' AND source_row=%s"""
        self.assertEqual(self.db.execute(choose, (resolution, self.asset, release, 2)).rowcount, 1)
        self.reject(choose, resolution, self.asset, release, 3, reason=errors.UniqueViolation)
