# Local PSX development handoff

2026-12-29. Stacked on draft #10 at 6b336bc. The [storage policy](PSX_LOCAL_CUSTODY.md)
was revised in f6da969. Application revision c41b8e8 adds M3 archive reads
and an offline M4 feature builder. No official workbook was opened or
hashed. No official reconciliation, persistent migration, import, training
or market accuracy is claimed.

## M3 historical display

Migration [010](../database/migrations/010_psx_archive.sql) joins the
security-barrier history and discovery views for the same release, security,
series and approved date interval. Inactive, expired, revoked and undiscovered
records are excluded. Source metadata determines the synthetic badge.
Keep 003 separate. The normal application login has no archive access.

The Markets page requests GET /api/v1/market/psx-history for administrators.
An optional asset UUID selects an instrument. Only the configured admin can
read it. The response contains the catalog and up to 1,500 latest approved
observations for one instrument. Dates are exchange calendar dates. Prices
and volumes are decimal strings. Null volume stays unavailable. No live
quotes, intraday bars, investments or valuation changes.

The feature is off without PSX_READER_DATABASE. For a separately approved
local installation the API expects development mode, loopback, no proxy,
a local HTTP frontend and a separate psx_academic database. Configure
PSX_READER_PORT, PSX_READER_ACCOUNT (the authorized administrator UUID)
and PSX_READER_PASSWORD privately. The psx_local_reader login needs the
psx_reader role with SELECT on the archive view, no ownership or raw
access. The disposable provisioning script is for tests only. Never reuse
the application password or put credentials in documentation.

To verify without official material, use Node 24, Python 3.13 and local
PostgreSQL binaries. Run npm ci, python -m pip install -r tools/psx/requirements.txt
and python tools/psx/check.py --archive-browser with installed Playwright
Chromium or E2E_BROWSER_CHANNEL set to chrome. The harness creates two
temporary databases, applies migrations twice to history, generates a
fixture release, simulates review and starts localhost. It stops the cluster
after testing. For rollback remove the reader configuration and restart.
Keep applied SQL in the ledger and correct it with a forward migration.

## M4 preparation and evidence

[prepare](../tools/psx/features.py) accepts one instrument and release at
a time. Supply a reviewed session calendar and fixed inclusive train and
validation end dates. The output records coverage, quality flags, exclusion
counts and chronological partitions. Duplicate keys exclude both rows.
Missing sessions, changing resolutions and invalid observations break the
ten-session window. No repair, price adjustment or open-based feature is
inferred. The current close and volume are compared with prior levels.
Volume direction describes observed activity. Neither output predicts
future price or establishes independent classification accuracy.

Selection under migration 004 is necessary but insufficient. It excludes
range failures even when only the opening value is outside the range.
A missing open can be eligible if all required fields have independent
clearance. A reviewed ML projection must supply release, identity, field,
corporate-action and ML approvals. The existing history view intentionally
returns ml_eligible false. Never turn on these flags in client requests.

The [public benchmark and World Bank results](REAL_DATA_CHECKPOINT.md)
remain separate. Re-running python -m ifms_analytics.phrasebank with the
documented libraries reproduced all metrics, splits, confusion matrices
and validation selection apart from fit durations. The 472-example test
set measures English sentiment only. The public source browser test covers
Pakistan development finance, event detail and benchmark display.

## Remaining approvals

See [C.3](PSX_C3_PREPARATION.md#conditions-before-any-official-dry-run).
Academic permission is owner-confirmed. Confirm remaining grant limits,
human security and database review, and an authenticated authorization
source with expiry and revocation before official intake. The current
intake and import tools only accept generated files. A separately reviewed
official path must authenticate the private baseline, use safe file handles
and reconcile in memory before any database write. Storage also requires
approved privileges and a recovery rehearsal. No disk or production changes.

## Local validation

Windows, Node 24, Python 3.13, application c41b8e8 and test update b3a4350.
No permanent database changes. All disposable clusters shut down.

- npm ci --prefer-offline --no-audit, npm run typecheck, npm run lint,
  npm run build and npm test passed (79 web, 43 API). The initial web
  mocks returned arrays for disabled history. Corrected to null and retested.
  npm audit --audit-level=moderate found no vulnerabilities.
- python tools/psx/check.py --app passed fresh/repeat migrations, 60
  application DB and 43 PSX tests including six preprocessing tests.
  The first repeat provisioning test caught a missing view allowlist
  entry. Corrected the reader check to accept the three named views only.
- python -m unittest discover -s deploy/ec2/tests -p test_archive.py
  passed 10. python -m pytest services/analytics/tests -q -W error passed 13.
- npm run test:e2e with the existing disposable Chrome harness passed 58,
  skipped three. python tools/psx/check.py --archive-browser passed the
  archive test separately including role checks, delayed switching and
  missing access. The opt-in World Bank test passed separately in
  world-bank-pk mode. The US real-provider test remained skipped.
- Independent static review passed on the second round after correcting
  stale selection, testing authorization and aligning feature eligibility.
  Human SQL and security reviews remain outstanding. Check the draft for CI.
