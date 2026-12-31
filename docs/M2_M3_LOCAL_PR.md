# Draft | High risk | PKR watchlists, valuation and PSX market display

Target feature/free-pakistan-sources at ce9ed60 from feature/pkr-market-completion.

## Changes and acceptance

- PORT-01 through PORT-03 retain the existing ledger. PORT-04 uses delayed
  equity quotes only on authorized valuation reads. Decimal totals and
  unrealized PKR and percentage returns exclude stale or missing prices.
  Incomplete portfolios show partial totals. Event snapshots exclude quotes.
- PORT-05 adds owner-scoped PostgreSQL lists, contracts, Express routes and
  React controls for seven symbols. Only public codes enter list items.
- MDAT-01 through MDAT-05 use bounded incremental collection, timestamped
  delayed display, inclusive archive ranges, nullable volume and validation.
  See [source limits](FREE_MARKET.md). No feed writes to archive or ledger.
- AUTH-01 through AUTH-05 covered by existing account and session regressions.
  The optional external identity provider was tested through mocks.

## Validation and UI evidence

Acceptance revision over 8e59aff, 2026-12-31. npm run typecheck, npm run lint,
npm run build and npm test passed (81 web and 55 API). Node --import tsx
--test --test-concurrency=1 passed 54 PostgreSQL tests across auth, discovery,
market, pkr-watch and portfolio. Earlier fresh and repeat migration checks and
10 packaging tests passed. The approved ws lockfile patch is 8.23.4.
The initial run on acb851f identified newer advisories on 8.23.2.

npm run test:e2e -- p1.spec.ts pkr-watch.spec.ts pkr.spec.ts passed in Chrome.
All seven watchlist entries survived an API restart in disposable testing.
Authorized localhost Chrome verified seven historical date ranges, five volume
charts, delayed quotes and logged-out denial. Five real equity quotes reconciled
with in-memory example positions including fees and cash. No trades were
entered on the existing account, which had no holdings. No restricted screenshots.

## Database, security and rollback

Backed up the local application DB and decoded the custom dump before migration.
Used the preserved checksum-matching migration set plus 016. Applied and replayed
via the existing migrator. Application grants on pkr.watchlists are SELECT,
INSERT, UPDATE and on pkr.watchlist_items SELECT, INSERT, DELETE. Existing
archive unchanged. No new credentials. Require independent database and
security review and latest hosted checks. No deployment or merge authorization.

To disable valuation unset IIPA_PKR_VALUATION_UNTIL and restart the API.
For code rollback use the prior revision with additive tables intact. Preserve
user data. Restore the private backup only into an isolated recovery target
and reconcile before any authorized switch.
