# Local M1-M6 integration

Use Node 24 with npm ci and the existing Python environments documented in
[analytics](../services/analytics/README.md) and [academic setup](PSX_ACADEMIC.md).
Keep the original bytes of applied SQL files, including line endings when
moving worktrees. A checksum mismatch stops migration. Never update stored checksums.

## Data separation

Migration 013 adds a custodian-only approval table. Verify the exact release,
identifier, dates, issuer, class, source field units and unique session keys
before adding a mapping. Use the PSX listings for [HBL](https://dps.psx.com.pk/company/HBL),
[LUCK](https://dps.psx.com.pk/company/LUCK), [SYS](https://dps.psx.com.pk/company/SYS),
[PSO](https://dps.psx.com.pk/company/PSO), [OGDC](https://dps.psx.com.pk/company/OGDC)
and the [index catalogue](https://www.psx.com.pk/psx/product-and-services/indices/kse-100-index).
Only extended_archive and extended_reports are additional reader views.
The analyst needs SELECT on reviewed_history and extended_reports.
Keep reader account, release expiry, revocation and read committed checks.
Display index levels in points without volume. Suppress invalid ranges and duplicates.

Run python tools/psx/activity.py only under current academic authorization.
It uses consecutive 2026 sessions and reported share volume only, including
corporate action periods. A missing session resets the rolling window.
Each stock uses a separate chronological 60/20/20 split and training-only fit.
Model flags and median baseline counts are descriptive. No anomaly accuracy
or adjusted returns are implied. Existing reports are never overwritten.

Migration 014 uses independent catalogue IDs under pkr. In the app database
grant the app role schema usage, SELECT on assets, SELECT and INSERT on
transactions and snapshots, SELECT, INSERT and UPDATE on portfolios, and
SELECT, INSERT and DELETE on derived holdings. The authenticated /api/v1/pkr
routes reuse ledger replay. Record cash separately from trade cost. Holdings
are unpriced. Do not grant access to the archive to the app role.

Migration 015 enables the [public feed](NEWS_SOURCES.md). The optional
IIPA_SENTIMENT_MODEL points to the private validated classifier. Keep it
outside the repository and frontend environment. Scores are headline
classifications with no independently measured local accuracy.

## Validation and recovery

Local checks passed on the proposed changes with npm run typecheck, npm run lint,
npm test, npm run build, npm audit --audit-level=moderate, python tools/psx/check.py
--app and the deployment archive tests. Browser smoke covered authentication,
manual portfolio creation, historical selection, analysis, public headlines,
inference and events. Use npm run test:e2e on a disposable DB for test trades.
Keep raw evidence and credentials local. Before any promotion obtain human
review and a restorable backup. Roll back by stopping the new runtime and
restoring the previous app and feed mode. Preserve the added tables and ledger
records. Never reimport the archive for a code rollback.
