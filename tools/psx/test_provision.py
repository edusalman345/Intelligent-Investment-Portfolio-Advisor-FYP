"""Provisioning checks run only against the throwaway cluster built by check.py."""
from pathlib import Path
import unittest

from psycopg import errors

from dbtest import connect


GRANTS = Path(__file__).with_name("grants.sql").read_text(encoding="utf8")


class Provisioning(unittest.TestCase):
    def test_guard_accepts_only_clean_separation(self):
        with connect() as owner, owner.transaction(force_rollback=True):
            owner.execute(GRANTS)
            self.assertTrue(owner.execute(
                "SELECT has_table_privilege('psx_reader','psx_private.history','SELECT')"
            ).fetchone()[0])

    def test_unsafe_role_topologies_fail_before_grants(self):
        changes = (
            "ALTER TABLE public.market_price_bars OWNER TO psx_app",
            "ALTER TABLE psx_private.dataset_files OWNER TO c1_app",
            "ALTER SCHEMA psx_private OWNER TO psx_app",
            "ALTER ROLE c1_app BYPASSRLS",
            "ALTER ROLE c1_migrator LOGIN",
            "ALTER ROLE psx_custodian LOGIN",
            "ALTER TABLE public.assets DISABLE ROW LEVEL SECURITY",
            "GRANT SELECT (reported_open) ON psx_private.historical_observations TO psx_importer",
            "GRANT SELECT (source_identifier) ON psx_private.historical_observations TO c1_importer",
            "GRANT INSERT (selected) ON psx_private.historical_observations TO psx_importer",
            "GRANT SELECT ON psx_private.instrument_resolutions TO c1_reader",
            "GRANT EXECUTE ON FUNCTION psx_private.map_asset(uuid,text,text,date,date,uuid,text) TO psx_reader",
            "GRANT EXECUTE ON FUNCTION psx_private.review_field(uuid,text,text,date,date,text,text) TO c1_importer",
            "GRANT SELECT (cell_metadata) ON psx_private.historical_observations TO psx_importer",
            "GRANT SELECT ON psx_private.historical_observations TO c1_reader",
            "GRANT EXECUTE ON FUNCTION psx_private.approve_discovery(uuid,text) TO psx_importer",
            "ALTER ROLE psx_app CREATEROLE",
            "GRANT pg_read_all_data TO c1_app",
            "GRANT psx_reader TO psx_app",
            "GRANT psx_reviewer TO c1_importer",
            "GRANT USAGE ON SCHEMA psx_private TO psx_app",
            "GRANT SELECT ON psx_private.historical_observations TO c1_app",
            "GRANT SELECT (reported_close) ON psx_private.historical_observations TO psx_app",
            "GRANT EXECUTE ON FUNCTION psx_private.reconcile(uuid) TO c1_app",
            "GRANT TRUNCATE ON public.assets TO psx_app",
        )
        with connect() as owner:
            for change in changes:
                with self.subTest(change=change), owner.transaction(force_rollback=True):
                    owner.execute("REVOKE SELECT ON psx_private.history FROM psx_reader")
                    owner.execute(change)
                    with self.assertRaisesRegex(errors.RaiseException, "Unsafe"), owner.transaction():
                        owner.execute(GRANTS)
                    self.assertFalse(owner.execute(
                        "SELECT has_table_privilege('psx_reader','psx_private.history','SELECT')"
                    ).fetchone()[0])

    def test_role_and_database_boundaries(self):
        with connect() as owner:
            self.assertEqual(owner.execute("""
                SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database()
            """).fetchone(), ("psx_custodian",))
            self.assertEqual(owner.execute("""
                SELECT count(*) FROM pg_roles WHERE rolname IN ('psx_custodian','c1_migrator')
                AND NOT (rolcanlogin OR rolbypassrls OR rolsuper)
            """).fetchone(), (2,))
        for role in ("app", "reviewer", "reader", "importer"):
            with self.subTest(role=role), connect(role) as db:
                self.assertEqual(db.execute("""
                    SELECT has_database_privilege(session_user,current_database(),'CONNECT'),
                           has_database_privilege(current_user,current_database(),'TEMP'),
                           has_database_privilege(current_user,current_database(),'CREATE')
                """).fetchone(), (True, role == "importer", False))

    def test_provisioning_requires_owner_context(self):
        with connect() as owner, owner.transaction(force_rollback=True):
            owner.execute("SET LOCAL ROLE psx_app")
            with self.assertRaisesRegex(errors.RaiseException, "Disposable"), owner.transaction():
                owner.execute(GRANTS)
