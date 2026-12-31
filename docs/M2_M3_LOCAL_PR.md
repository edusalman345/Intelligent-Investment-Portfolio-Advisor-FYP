# Local draft | High risk | PKR watchlists and PSX market display

Target feature/free-pakistan-sources at ce9ed60 from feature/pkr-market-completion.
Local only. No hosted submission, staging or deployment.

## Task 2 changes and acceptance

- PORT-01 through PORT-03 retain existing ledger behavior. PORT-04 has decimal
  calculations tested with eligible fixtures only. Missing quotes leave partial
  totals and unavailable P/L. Real valuation requires explicit rights and a
  separately reviewed source binding and snapshot policy.
- PORT-05 adds owner-scoped PostgreSQL lists, contracts, Express routes and
  React controls for the seven pilot symbols. Only codes enter list items.
- MDAT-01 through MDAT-05 use bounded incremental collection, timestamped
  delayed display, historical selection and inclusive ranges, nullable volume
  and validation. See [source limits](FREE_MARKET.md). Index volumes remain
  unavailable. No feed writes to the archive or ledger.

## Validation and UI evidence

Local changes over ce9ed60 on 2026-12-31, with existing dependencies and
only the approved ws 8.23.2 patch. npm run typecheck, lint and build passed.
npm test passed 81 web and 54 API checks. Python unittest discovery under
deploy/ec2/tests with test_archive.py passed 10 checks.

Node with --import tsx --test --test-concurrency=1 passed 44 PostgreSQL
checks in discovery, market, pkr-watch, portfolio and subscriptions.
The initial fresh database provision failed under the restricted app role.
Use IFMS_PRECREATED_TEST_DATABASE with a separate empty disposable database
matching the subscription test's generated name format. Replay passed without
changing privileges. All seven list items survived an API process restart.

npm run test:e2e -- p1.spec.ts pkr-watch.spec.ts pkr.spec.ts passed in Chrome
using disposable users. Read-only checks separately verified all seven archive
series and repeated delayed provider reads with daily volume. No restricted
screenshots or existing-account browser session. PR #14 Linux audit failed on
ws and Windows was cancelled. Hosted audit and CI pending on this local change.

## Risk, deployment and rollback

Independent database and security reviews remain required. Migration 016
ran only on disposable databases. Before using the existing localhost app,
obtain approval for backup, migration and minimum application privileges
on pkr.watchlists (SELECT, INSERT, UPDATE) and pkr.watchlist_items
(SELECT, INSERT, DELETE). Confirm authorized account display in Chrome.
Keep announcement access disabled. To roll back, stop the local process
and use the prior revision with additive tables intact. Preserve snapshots,
archive and user records. No merge or deployment authorized.
