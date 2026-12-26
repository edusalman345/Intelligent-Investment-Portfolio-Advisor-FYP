"""Exercise actual connection loss and lock contention in the disposable cluster."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from uuid import uuid4

from psycopg import errors

import check
import importer
from dbtest import connect


class ImportRecovery(unittest.TestCase):
    def test_failed_shutdown_preserves_cluster_for_inspection(self):
        # No processes are started. The enclosing test directory owns the fake cluster.
        def simulate(*args, **kwargs):
            if args[0] == "initdb":
                Path(args[args.index("-D") + 1]).mkdir()
            elif args[-1] == "stop":
                raise subprocess.CalledProcessError(1, "pg_ctl")

        with (
            tempfile.TemporaryDirectory() as root,
            patch.dict(os.environ),
            patch.object(tempfile, "tempdir", root),
            patch.object(check, "run", side_effect=simulate),
            patch.object(check, "exercise"),
            patch("sys.argv", ["check.py"]),
            patch("subprocess.check_output", return_value=b"v24.0.0"),
        ):
            with self.assertRaises(subprocess.CalledProcessError):
                check.main()
            self.assertEqual(len(list(Path(root).glob("c1_*/cluster"))), 1)

    def test_disconnect_after_copy_releases_lock_and_discards_run(self):
        # Isolate this attempt from already committed demo revisions.
        fingerprint = uuid4().hex * 2
        start = "SELECT psx_private.start_import(%s)"
        files, hashes = self.enterContext(importer.inputs(1))
        first = self.enterContext(connect("importer"))
        retry = self.enterContext(connect("importer"))
        first.execute("BEGIN")
        abandoned = first.execute(start, (fingerprint,)).fetchone()[0]
        stats, sheets = importer.stage(first, files)
        importer.persist(first, abandoned, files, hashes, sheets)
        importer.verify(first, abandoned, stats, hashes)

        with self.assertRaises(errors.LockNotAvailable), retry.transaction():
            retry.execute("SET LOCAL lock_timeout = '250ms'")
            retry.execute(start, (fingerprint,))

        # No COMMIT or explicit ROLLBACK. PostgreSQL must release the transaction.
        first.close()
        with retry.transaction(force_rollback=True), connect() as owner:
            retry.execute("SET LOCAL lock_timeout = '5s'")
            replacement = retry.execute(start, (fingerprint,)).fetchone()[0]
            self.assertNotEqual(replacement, abandoned)
            self.assertEqual(owner.execute("""
                SELECT (SELECT count(*) FROM public.data_sources WHERE id=%s),
                       (SELECT count(*) FROM public.ingestion_runs WHERE source_id=%s),
                       (SELECT count(*) FROM psx_private.dataset_releases WHERE source_id=%s),
                       (SELECT count(*) FROM psx_private.dataset_files WHERE release_id=%s),
                       (SELECT count(*) FROM psx_private.historical_observations WHERE release_id=%s)
            """, (abandoned,) * 5).fetchone(), (0, 0, 0, 0, 0))
            counts, manifest = importer.stage(retry, files)
            self.assertEqual((counts, manifest), (stats, sheets))
            importer.persist(retry, replacement, files, hashes, manifest)
            importer.verify(retry, replacement, stats, hashes)
