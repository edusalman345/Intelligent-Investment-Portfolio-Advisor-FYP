# Local PSX development handoff

2026-12-29. Local academic import and pilot on feature/official-psx-local,
stacked on #11 at 9de3d35. Owner-directed [C.3](PSX_C3_PREPARATION.md#conditions-before-any-official-dry-run)
revision 9333118 and application a3eaee7. Keep all private evidence,
checkpoints, accounts, extracts and numerical market reports off GitHub.

## Local setup

The [academic CLI](../tools/psx/academic.py) requires an authorized
custodian, restricted storage and an independent private baseline.
Preserve original observations and metadata. Keep all private verification
and analysis results with the custodian. This document describes the
implementation and tests with generated data only.

Local-only prerequisites are Node 24, Python 3.13, PostgreSQL, the existing
[PSX requirements](../tools/psx/requirements.txt) and the pinned scientific
libraries in the [analytics guide](../services/analytics/README.md#academic-sentiment-benchmark).
Run from this checkout with the root and tools/psx on PYTHONPATH. Configure
PSX_CUSTODY (private parent), PSX_BASELINE (trusted prior checkpoint) and
PSX_LOCAL_AUTH (academic) privately for this run. Never pass credentials
to the browser or store authorization in Git. Clear PG variables and
database URLs before running the offline jobs. Use python tools/psx/academic.py
dry-run, then the same entry point with import, then python tools/psx/ogdc.py.
The local launcher and account file stay with the custodian. The application
uses the reader settings below and world-bank-pk news mode.

Migration [011](../database/migrations/011_psx_academic.sql) adds a separate
academic release function and private model reports. [012](../database/migrations/012_psx_report_scope.sql)
binds report visibility to discovery on the actual observation date.
Apply via the existing migrator twice with temporary owner access. Disable
that login afterward. The local custodian provisions the inactive pilot UUID,
loader with importer role and analyst with reviewer role. Grant academic
start in place of synthetic start, reviewer insert on market_reports, and
reader select on current_reports and archive. Use separate SCRAM accounts.
The protected local configuration contains port, loader and analyst
credentials and pilot UUID. The disposable grants script is never a
persistent installer.

Recovery uses transaction rollback and replay of authenticated originals.
The disposable tests exercised disconnect, retry, lock contention, release
rollback and revocation. For a lost cluster use a fresh isolated destination,
reapply migrations and restricted grants, replay intake and repeat checks
before enabling access. No full physical disaster restore was performed.
Disable the reader and revoke the release on withdrawal. Local display
has a 30-day review cutoff, not a representation of the PSX license term.
Do not automatically renew. No production approval or human review implied.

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

The [issuer](https://ogdcl.com/investors/shares-information?language=en)
identifies OGDC ordinary shares. Only 2025-26 stockwise closing prices and
traded volumes with positive activity and reviewed fields are supported by this code.
No candle promotion or financial use. The display decision does not confer
general ML eligibility. The [pilot](../tools/psx/ogdc.py) independently
limits the local descriptive analysis to this identity, active reviewed
fields and aligned observed sessions. Exclude the week before each
[issuer dividend book closure](https://ogdcl.com/investors/shares-information/dividend-chronology?language=en)
through two days after its start. This screen cannot rule out every
corporate action or establish adjusted returns.

The [market model](../tools/psx/market_model.py) fits a seeded Isolation
Forest to trailing close and volume deviations and volume change. Split
the session calendar chronologically at 60% and 80% before rejecting
incomplete windows. Fit only on training windows. Settings are fixed in
advance. Store version, settings, elapsed fit time, flag counts, overlap,
trend and evaluation periods privately. Counts compare screen behavior.
Without independent labels they cannot measure accuracy. The [sentiment
benchmark](REAL_DATA_CHECKPOINT.md) is separate.

## Public and synthetic checks at a3eaee7

- npm ci --prefer-offline --no-audit, npm run typecheck, npm run lint,
  npm run build, npm test (79 web, 43 API) and npm audit --audit-level=moderate passed.
- python tools/psx/check.py --app passed 60 DB and 49 PSX tests after
  correcting the expected private table inventory. The optional model fit
  test uses local scientific packages and skips without them in hosted CI.
- python -m unittest discover -s deploy/ec2/tests -p test_archive.py passed
  10. python -m pytest services/analytics/tests -q -W error passed 13.
  Repeated Financial PhraseBank training matched all published scores.
- Independent agent review passed after fixing date-scoped visibility and
  incomplete-row validation. Human review is still required before merge.
