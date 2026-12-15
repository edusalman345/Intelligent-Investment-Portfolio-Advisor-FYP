# IIPA project context

Snapshot 2026-12-15. Current deliverable **M6 Event Detection Engine frontend**
on `feature/frontend-foundation`, continued from the verified M4 checkpoint
`e83b205`. The foundation branched at `48dcfa39855d70cc3a8172a2efc015a25939ba6c`;
the most recent verified application checkpoint in that base is `7ea65ea`.
The Pakistan-first integration plan remains a separate workstream.
[Implementation plan](docs/P1_FINAL_IMPLEMENTATION_PLAN.md),
[scope decision](docs/PAKISTAN_MARKET_SCOPE.md) and [source registry](docs/DATA_SOURCE_REGISTRY.md).
Read [AGENTS.md](AGENTS.md) first and compare the recorded checkpoints with the
current branch and working tree.

## Project overview

**Intelligent Investment Portfolio Advisor (IIPA)** is the owner-approved name.
The original Proposal and legacy `IFMS` identifiers use Intelligent Financial
Management System. See [branding](docs/branding.md). The objective is to help
investors track holdings and understand market context, eventually combining
financial observations, news, events and portfolio analytics with grounded explanations.

The twelve-module, sixty-feature roadmap is defined by the local Proposal (Table 1, p. 5),
[PRD §6 and §10](IFMS_PRD_v1.0.docx), [TRD §3, §9 and §19](IFMS_TRD_v1.0.docx)
and [database design](IFMS_Database_Backend_Schema_v1.0.docx).
P1 Mid is M1–M3 (15 features). Subscription Plans is a separately approved
prototype enhancement. Brokerage integration, trade execution, automatic
rebalancing, custody, guaranteed advice and production-grade infrastructure
are outside the approved prototype. Subscription billing and entitlements
are outside the enhancement.

Current workflow: sign in → manage portfolios, transactions and watchlists →
search assets and view observations → value holdings using eligible cached prices.
The team requested a PSX-first investment universe, PKR for new Pakistani
portfolios and KSE-100 as benchmark. External inputs include domestic and
international news, commodity prices, USD/PKR and economic releases.
P1 Final adds news processing, analytical signals and events. User-specific
relevance, monitoring and alerts remain later milestones.

## Technology stack

| Area | Approved/planned | Implemented at this base |
|---|---|---|
| UI | React, Tailwind CSS, Chart.js | React/TypeScript, Vite, Tailwind, Chart.js and React Router |
| App and storage | Node/Express REST, PostgreSQL | Node 24.x, Express/TypeScript, pg, Zod, Decimal.js and versioned SQL |
| Analytics and language | Python/FastAPI, Pandas, NumPy, scikit-learn, selected NLP libraries, grounded OpenAI explanations | Python 3.13/FastAPI health foundation. No model, analytics pipeline, NLP or OpenAI integration |
| Market/news | Proposed licensed PSX daily and intraday candidates, Pakistan/global news and official macroeconomic sources | Alpha Vantage US daily adapter and explicitly labeled development fixtures. PSX, PKR portfolios and news integration unimplemented |
| Authentication | Account lifecycle and role enforcement | Email/password and Google server OAuth with database-backed sessions |
| Tooling/hosting | VS Code, GitHub and Docker for reproducible demo | Native Windows demo per owner decision; Docker deferred. GitHub Actions validates code. AWS EC2 runbook uses Ubuntu 24.04, PostgreSQL 16, systemd and Nginx HTTPS; deployed revision unverified |

## Architecture

- [apps/web](apps/web) contains public sign-in/recovery and protected portfolio,
  market, watchlist, settings and subscription routes. `App.tsx` owns routing,
  `auth.tsx` holds session state, and `api.ts` calls relative `/api/v1` routes
  with cookies and CSRF headers. Vite proxies locally. Nginx is the AWS equivalent.
- [services/api](services/api) owns business rules. `src/server.ts` starts Express;
  `src/app.ts` mounts routers, security middleware, `/health` and `/ready`.
  PostgreSQL stores owner-scoped identities and portfolios, and shared market data.
  [Shared contracts](packages/contracts) define response types.
- `market-provider.ts` normalizes provider observations. `market.ts` persists
  accepted records, ingestion runs and issues. `portfolio.ts` uses `ledger.ts`
  and `valuation.ts` to derive holdings and valuation. Market provenance reaches
  the UI alongside dates and freshness.
- [services/analytics](services/analytics) is a separate process with
  `GET /health` and `GET /ready`. No current Express-to-FastAPI business calls
  or FastAPI database dependency.
- Use the [P1 REST and screen inventory](docs/p1-implementation-plan.md#rest-api-inventory)
  for full routes. Code is authoritative for current behavior.

## Module progress

Statuses: `NOT_STARTED`, `IN_PROGRESS`, `IMPLEMENTED`, `TESTED`,
`COMPLETED`, `BLOCKED`. Completion requires implementation and acceptance
evidence within the approved milestone. The [P1 feature matrix](docs/p1-real-world-acceptance.md)
and [later localhost verification](LOCAL_DEMO_SETUP.md#validation-performed-on-this-pc)
support the three P1 Mid completion entries.

| Module and status | Approved features and implementation | Code/API/data, dependencies and evidence |
|---|---|---|
| **1. User Authentication** · `COMPLETED` (P1 Mid) | Registration/login, password management, roles, profile, sessions. Implemented email/password and Google sign-in/linking, recovery, password changes, investor/admin enforcement and revocation. Recovery delivery uses a private local outbox. Production mail is pending. | `auth.ts`, `google.ts`, `auth-context.ts`, `AuthPages.tsx`, `Settings.tsx`. `/auth/*`, `/me`. Users, preferences, identities, sessions, OAuth transactions, reset tokens and audit logs. PostgreSQL and optional configured Google Web OAuth client. Auth unit/integration, race and browser coverage. Owner confirmed real localhost Google login/logout on Nov 11; earlier linking acceptance is in [P1 validation](docs/p1-validation.md). |
| **2. Portfolio Management** · `COMPLETED` (P1 Mid) | Portfolio creation, holdings, transactions, valuation and watchlists. Implemented edits/archive, fractional ledger/cash records, reversals, holdings and cached-price valuation. Event-driven snapshots satisfy accepted history scope. Daily reconstruction is a future enhancement. | `portfolio.ts`, `ledger.ts`, `valuation.ts`, `Portfolios.tsx`, `Watchlists.tsx`. `/portfolios/*`, `/watchlists/*`. Portfolios, transactions, holdings, valuation snapshots, watchlists and items. Depends on M1 and M3 prices; USD only with separate cash. Unit, ownership/concurrency integration and real-cache browser coverage. Missing/stale quotes are disclosed. |
| **3. Market Data Management** · `COMPLETED` (P1 Mid) | Collection, latest price updates, historical data, trading volume and validation. Implemented US/USD equity discovery, daily OHLCV, provider status, admin refresh and diagnostics. Expanded live economic feeds remain deferred; existing fixture observations are labeled. | `market.ts`, `market-provider.ts`, `Markets.tsx`. `/assets/*`, `/market/*`. Assets, sources, quotes, bars, economic observations/indicators, ingestion runs and issues. PostgreSQL and authorized Alpha Vantage credentials/quota. Unit, discovery/market integration and five-stock provider/cache/browser evidence. Data is EOD; compact history is unadjusted and up to 100 bars per fetch. |
| **4. ML Intelligence Engine** · `NOT_STARTED` (P1 Final) | Frontend preview covers sentiment, anomaly and activity trend detection, model training history and evaluation. Analytics implementation remains pending. | Candidate integration point `services/analytics`. Needs approved labeled data, validated inputs and evaluation criteria. |
| **5. Financial News Processing** · `NOT_STARTED` (P1 Final) | Frontend preview covers news-source integration, collection, categorization, deduplication and metadata. Provider integration remains pending. | Needs authorized feed, data rights and ingestion limits. |
| **6. Event Detection Engine** · `NOT_STARTED` (P1 Final) | Frontend preview covers event identification, classification, entity identification, significance and related developments. Analytics implementation remains pending. | Depends on normalized news and evaluated classification/entity methods. |
| **7. Impact Relevance Engine** · `NOT_STARTED` (P2 Mid) | Pending asset-event mapping, portfolio relevance, sector impact, historical comparison and scoring. | Depends on event and asset identities, M2 holdings and historical observations. |
| **8. Portfolio Risk Analysis** · `NOT_STARTED` (P2 Mid) | Pending allocation, concentration, volatility, exposure and risk indicators. Current valuation supplies inputs only. | Depends on portfolio holdings, consistent market history and risk methodology. |
| **9. Forecasting Engine** · `NOT_STARTED` (P2 Mid) | Pending trend analysis, training, forecast generation/evaluation and uncertainty reporting. | Needs time series and approved validation/backtesting design. |
| **10. Scenario Analysis** · `NOT_STARTED` (P2 Final) | Pending what-if, stress and asset-change scenarios, exposure comparison and results. | Depends on holdings, risk calculations and approved scenario inputs. |
| **11. Event Memory Monitoring** · `NOT_STARTED` (P2 Final) | Pending saved future events, company/topic monitoring, timelines and emerging themes. | Depends on normalized events and monitoring cadence. |
| **12. Intelligent Alerts Assistant** · `NOT_STARTED` (P2 Final) | Pending personalized/prioritized alerts, evidence-based explanations, natural-language assistant and history. | Depends on event/relevance and analytical outputs; planned grounded language layer. |

For each of M4–M12, the checked-out source has no module-specific implementation,
partial feature, API route, migrated table or feature tests. Proposed routes and
tables are design references in the PRD/TRD/schema. Dependencies shown are planning
inputs, with exact choices and readiness still requiring milestone preflight.

**Separate enhancement — Subscription Plans** · `COMPLETED` locally.
`Subscription.tsx`, `subscriptions.ts`, protected `/subscription` and
`GET /api/v1/subscription-plans`. Free $0 and Pro Coming Soon come from
`subscription_plans`; no price for Pro, purchase flow or access restriction.
Migration seed, API authorization and browser UI tests passed.

## Database context

[Migration 001](database/migrations/001_p1_foundation.sql) creates 21 domain
tables across M1–M3, including audit/quality data. [Migration 002](database/migrations/002_subscription_plans.sql)
adds the two-row plan catalog. `services/api/src/db/migrate.ts` tracks checksums in
`schema_migrations`, locks migration execution and applies each migration in a
transaction. Latest recorded local check found both migrations, 23 tables including
the ledger, 53 indexes and 247 constraints. Fresh/repeat runs also passed on
disposable PostgreSQL 16. The proposed PSX/PKR, news, analytics and event changes
are additive and remain in planning.

Users own portfolios/watchlists and sessions; identities attach to users.
Transactions and persisted holdings belong to portfolios, while asset references
connect holdings and watchlist items to provider prices. Snapshots preserve
valuation history per portfolio. Quotes/bars reference an asset and source.
Subscription plans have no user relationship.

## Authentication and security

Scrypt password hashes; hashed opaque session and reset tokens; HttpOnly,
SameSite=Lax cookies, Secure in production; expiry, revocation and single-use reset.
Google uses bound, expiring single-use state, PKCE S256, nonce and server-side
ID-token validation with audience and verified email checks. Account linking is
explicit and tied to the authenticated session. Matching email alone grants no link.

Express enforces exact Origin/CORS, CSRF for authenticated writes, role and
ownership checks, parameterized queries, validation, request limits and
sanitized provider errors. Proxy trust is opt-in for loopback Nginx. See
[security and E2E evidence](docs/p1-validation.md) and [local review](LOCAL_DEMO_SETUP.md).
Recheck public OAuth, TLS, backup/restore and production mail in their respective
approved tasks. Local checks do not establish the currently deployed behavior.

## Development environment

Use Git, Node 24.x, npm and PostgreSQL 16 or 18. Dec 9 PSX preflight verified
portable Node 24.23.0/npm 11.21.3 for a temporary shell. The machine default
remains Node 26.12.1. [Local demo setup](LOCAL_DEMO_SETUP.md) covers private
configuration and database creation. Under the repository root:

```powershell
npm.cmd ci
npm.cmd run demo:migrate
npm.cmd run demo:check
npm.cmd run demo
```

The guarded launcher targets development database `fyp_portfolio_dev` on loopback
5432. It builds Express, binds API `127.0.0.1:3001` and starts Vite. Open
`http://localhost:5173`. API is `http://localhost:3001`; Google callback is
`http://localhost:3001/api/v1/auth/google/callback`. Keep the browser hostname
consistent. For separate startup use `npm.cmd run build -w @ifms/api`,
`npm.cmd run start -w @ifms/api` and `npm.cmd run dev -w @ifms/web`. The original
`npm.cmd run dev` watch workflow also exists. Optional analytics uses Python 3.13
and `uvicorn ifms_analytics.app:app --host 127.0.0.1 --port 8001 --reload` from its
installed virtual environment. See the [analytics setup](services/analytics/README.md).
No Docker configuration in this baseline.

Environment names from [.env.example](.env.example): `DATABASE_URL`,
`TEST_DATABASE_URL`, `FRONTEND_ORIGIN`, `HOST`, `PORT`, `NODE_ENV`,
`SESSION_HOURS`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`,
`MARKET_PROVIDER`, `ALPHA_VANTAGE_API_KEY`, `QUOTE_MAX_AGE_HOURS`,
`MAIL_OUTPUT_DIR`, `ANALYTICS_HOST`, `ANALYTICS_PORT`, `TRUST_PROXY_LOOPBACK`.
Store values privately. Keep production configuration separate.

Use `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`,
and `npm.cmd audit --audit-level=moderate`. Use `npm.cmd run test:db` and
`npm.cmd run test:e2e` with distinct disposable databases as documented.
Never point test resets at the normal development or production DB. In real-data
demo mode preserve provider cache and avoid the synthetic `db:seed` command.

## GitHub context

- [Repository](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP).
  `feature/frontend-foundation` uses the separate ignored worktree
  `.tmp/frontend-foundation`, branched from `origin/docs/p1-final-preflight` at
  `48dcfa3`. The primary `feature/p1-pakistan-market-foundation` checkout still
  contains uncommitted PSX/PKR and dependency work.
- Existing PR stack verified open: [#1 repository management](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/1)
  (ready for review), [#2 orchestration](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/2)
  (draft), [#3 earlier P1 work](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/3)
  (draft). The demo and context branches are separate from this stack.
- [Recorded main protections](docs/repository-management-setup.md#verified-main-protections)
  include a PR, an approving review, conversation resolution, and no forced push or
  deletion. Reverify enforcement before release. Owner approval is required for merge.
- [CI for 7ea65ea](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/43081872314):
  all four jobs reported success (Windows/Linux quality, PostgreSQL/browser,
  analytics). Workflows are validation only.
- AWS is the owner-reported production host. [EC2 runbook](deploy/ec2/README.md)
  and [deployment checks](deploy/ec2/validation.md) describe repository tooling,
  not live AWS state. Owner reported Vercel suspended before demo pushes.

## Architectural decisions

| Decision | Reason, constraints and reference | Status |
|---|---|---|
| IIPA branding with legacy internal names | Approved presentation change preserves routes, schema and packages. [Branding](docs/branding.md). | Implemented |
| Native localhost workflow, guarded compiled API | Owner selected Windows without Docker. Compiled Express avoided watch startup trouble on this PC. [Launcher](scripts/local-demo.ts). | Tested |
| USD ledger with event-driven snapshots | Preserve exact decimal arithmetic and auditability. Daily reconstruction deferred by owner. [Acceptance](docs/p1-real-world-acceptance.md). | Accepted |
| Real EOD source plus separate fixtures | Real data retains provenance and freshness; quotas or failures preserve good cache. [Provider](services/api/src/market-provider.ts). | Tested |
| Pakistan-first investment universe | Five PSX equities, KSE-100 benchmark, PKR defaults for new PSX portfolios and external context. Legacy US pilot is superseded for the target, with its implementation and records preserved. [Scope](docs/PAKISTAN_MARKET_SCOPE.md). | Team requested, supervisor confirmation pending where applicable |
| Existing PG16 cluster and versioned EC2 releases | Avoid cluster replacement; retain backups, app rollback and explicit database recovery. [Runbook](deploy/ec2/README.md). | Locally validated; live release unverified |
| FastAPI foundation before models | P1 Mid business rules stay in Express. TRD assigns future analytical computation to Python and grounded explanations to language AI. | Foundation only |

## Known issues and blockers

- Market quota, compact EOD history and stale cached observations are accepted P1
  limits. Check provider authorization and freshness before a new demo.
- Local password reset uses an ignored outbox; deployed delivery needs a production
  adapter if required. Public runtime, OAuth and restore checks remain unverified
  in this snapshot. Keep local and production evidence separate.
- P1 Final preflight is `ACTION_REQUIRED`. Confirm the refined scope, PSX data
  licensing and entitlement, allowed domestic/global news use, and Pakistan
  evaluation labels. All five pilot identities and one daily sample window were
  verified. Per-ticker five-minute coverage and examiner display scope remain open.
- The temporary Node 24 demo guard, lint, typecheck, 68 unit tests and build passed.
  The default runtime and installed dependency advisories remain open. A scratch
  npm lockfile audit and two pinned Python candidate checks returned zero findings.
  The plan records the candidates and the isolated validation still required.
- Older P1 notes are snapshots. The implementation plan mentions readiness for
  the foundation alone and AWS deferred. Current Express requires both migrations
  and the repository has an EC2 runbook. Earlier three-symbol evidence was expanded
  to five. Historical records are preserved.
- Proposal pp. 5 and 11–12 were extracted and cross-checked against PRD §§6.4–6.6
  and 10, TRD §§9 and 19, and the proposed schema during this preflight.

## Current development state

The protected `/modules` directory groups all 12 approved modules and 60 PRD
features, with existing links for M1–M3 and planned labels for M4–M12. The
development-only `/modules/preview` route uses the same workspace and a typed
adapter with deterministic PSX/PKR fixtures. Its chart, table, selector, status
and evidence components live in `apps/web/src/foundation` and are reusable with
a future API-backed adapter. The existing auth guard, API transport, financial
calculations, subscription flow and schema remain at the verified baseline.

Phase 1 touched `App.tsx`, `apps/web/src/foundation`, the foundation Playwright
spec and this context. There are no schema changes. Disposable regression
databases use the existing migrations. The branch inherits the baseline
dependency audit findings. Security fixes in the separate PSX worktree are
pending their own verified checkpoint.

Validated with Node 24.23.0. `npm run lint`, `npm run typecheck`, `npm run build`
and `npm test` passed (37 web and 33 API tests). The built web assets excluded
the preview route and fixture identifiers. `npm run test:db` passed all 56
integration tests on disposable PostgreSQL, including cross-user checks.
Playwright reported a pass for the foundation spec during the initial suite.
Full browser validation remains incomplete. The branding test and suite
teardown timed out during the Chrome retry, and the recorded-real-data test
was skipped in fixture mode. A later expansion of the browser spec timed out
and was removed. Independent source review passed after the read-only selector
correction. `npm audit --audit-level=moderate` reported five inherited findings
(four high, one critical), so the branch remains for draft review.

### M5 frontend checkpoint

The development-only News feed, article detail and administrator operations
screens cover NEWS-01 through NEWS-05. The source catalog and collection runs
use deterministic local state. Feed filters cover category, source, PSX asset
and PKT date. Canonical cards retain duplicate-source evidence, and detail
distinguishes publication, discovery and ingestion. The existing protected
workspace checks `ADMIN` before rendering operations. Production builds
exclude the News entry and fixtures. This phase added no API, migration or
real news provider. The primary PSX/PKR checkout remains separate.

Node 24.23.0 lint, typecheck, build, 42 web and 33 API unit tests passed.
Targeted Chrome Playwright passed four M5 tests and the foundation test on a
disposable setup. The full legacy E2E suite was outside the M5 run and the
earlier branding/teardown timeout remains open. The current `npm audit --json`
failed on inherited findings in the unchanged dependency tree, including
cross-spawn, minimatch, React Router, ws and dependent entries. Independent
source re-review passed. [News evidence](docs/ui-evidence/m5-news) ·
[Draft PR #4](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4)

### M4 frontend checkpoint

The development-only Intelligence workspace covers ML-01 through ML-05. Investors can
review PSX sentiment, market/news anomalies and activity trends with asset and
Pakistan-calendar date filters. Administrators can inspect simulated run history
and compare compatible evaluation snapshots using the documented metrics. Signals
reuse canonical M5 article routes via a shared evidence contract. The adapter
boundary is ready for future integration. No model execution, provider/API calls,
dependency changes or migrations were introduced.

Changes include `apps/web/src/intelligence`, the protected wiring in `App.tsx` and
the Modules directory, the shared `foundation/articleEvidence.ts` contract and
`tests/e2e/intelligence.spec.ts`. This work used the isolated frontend checkout.
[Screenshot evidence](docs/ui-evidence/m4-intelligence)
[Draft PR #4](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4)

Node 24.23.0 workspace lint, typecheck and build passed. `npm test` passed
45 web and 33 API unit tests. `npm run test:db` passed all 56 integration tests
on disposable PostgreSQL, including cross-user controls. Focused Playwright
passed five M4, four M5 and one foundation test on Chrome with a separate
disposable PostgreSQL database. The preview browser tests detected zero API
requests outside the session endpoint. The production bundle excluded the
preview routes and fixture markers. Six desktop and one mobile screenshot
were captured from synthetic records.

`npm audit --audit-level=moderate --json` failed on 13 inherited entries
(12 high, one critical). The lockfile was unchanged. The legacy full E2E suite
was outside this run. Its earlier branding/teardown timeouts and skipped
recorded-real-data scenario remain separate from the scoped browser results.

### M6 frontend checkpoint

The authenticated development preview covers EVENT-01 through EVENT-05 with an
overview, filterable feed, and event detail sections for classification, evidence,
entities, general significance and related developments. Investor and administrator
access is read-only. The typed adapter reuses canonical M5 articles and links
to exact M4 signals, alongside attributable market observations. Stable event and
entity identifiers and PSX asset mappings support future M7 reuse. Unconfirmed
entities and missing or conflicting evidence stay visible. All scores are simulated.
No APIs, database changes, dependency changes or analytical services were introduced.

Changes are scoped to `apps/web/src/events`, protected routing and the Modules
directory, `tests/e2e/events.spec.ts` and the screenshot evidence. Development
used the isolated frontend checkout.
[Feature-to-screenshot matrix](docs/ui-evidence/m6-events/README.md)
[Draft PR #4](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4)

Node 24.23.0 workspace lint, typecheck and production build passed. Bundle checks
found core routes and excluded M4, M5 and M6 preview routes, styles and fixture
markers. `npm test` passed 49 web and 33 API tests. `npm run test:db` passed all
56 PostgreSQL integration tests on a disposable database, including cross-user
authorization. Focused Chrome Playwright passed 15 tests across M6, M4, M5 and
the foundation, with zero API requests outside the session endpoint. Six desktop
captures and one mobile capture are linked in the matrix. Independent source
re-review passed.

The Phase 4 npm audit reported 13 inherited dependency findings (12 high and
one critical) in the unchanged lockfile. The full legacy E2E suite was outside
this run. The earlier branding and teardown timeouts and fixture-mode skip of
recorded real data remain separate from the scoped browser results.

## Next steps

1. Review the M6 preview and screenshot matrix in draft PR #4.
2. On approval of the next phase, reuse M6 event, entity, asset and evidence
   identifiers in the M7 Impact Relevance frontend.
3. Reconcile the PSX/PKR and dependency security checkpoint separately. Live
   integration still requires approved data rights, API contracts and server-side
   authorization.
