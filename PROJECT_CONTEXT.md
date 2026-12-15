# IIPA project context

Snapshot verified 2026-12-15. The latest application checkpoint is
`d9034e085a2515655ad9a36abac0a2631416d83b` on `feature/frontend-foundation`.
Phase 4 ended at the M6 Event Detection frontend. The next frontend phase is
M7 Impact Relevance when assigned. Read [AGENTS.md](AGENTS.md) and
[Frontend handoff](docs/FRONTEND_HANDOFF.md), then verify HEAD, the working tree,
and [draft PR #4](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4). Use the
[session startup guide](docs/CODEX_START_HERE.md) in a fresh Codex session.

## Objective and approved scope

Intelligent Investment Portfolio Advisor (IIPA) is a university FYP for tracking
paper portfolios and examining market, news, and event evidence with traceable
analysis. Retain legacy IFMS package identifiers and the approved IIPA branding.
The roadmap contains 12 modules and 60 features, five in each module. The
[checked-in feature index](apps/web/src/foundation/modules.ts) mirrors
[PRD section 6](IFMS_PRD_v1.0.docx). Consult the [TRD](IFMS_TRD_v1.0.docx),
[database design](IFMS_Database_Backend_Schema_v1.0.docx), and
[P1 Final plan](docs/P1_FINAL_IMPLEMENTATION_PLAN.md) for assigned work. The
Proposal PDF is local-only and was cross-checked during P1 Final preflight.

| Milestone | Module | Verified state on this branch |
| --- | --- | --- |
| P1 Mid | M1 User Authentication | Working email/password and Google sign-in/linking, roles, profiles, recovery and session management. |
| P1 Mid | M2 Portfolio Management | Working USD portfolios, holdings, fractional transactions/reversals, cached-price valuation and watchlists. |
| P1 Mid | M3 Market Data Management | Working US/USD discovery, quotes, daily OHLCV, volume and validation/refresh diagnostics. |
| P1 Final | M4 ML Intelligence Engine | Development preview for sentiment, anomalies, activity trends, simulated training history and evaluation. |
| P1 Final | M5 Financial News Processing | Development preview for sources, collection, categorization, duplicates and metadata. |
| P1 Final | M6 Event Detection Engine | Development preview for identification, classification, entities, significance and related events. |
| P2 Mid | M7 Impact Relevance Engine | Planned. Uses events, PSX asset and sector mappings, holdings and historical comparisons. |
| P2 Mid | M8 Portfolio Risk Analysis | Planned. Uses holdings, prices and exposure inputs. |
| P2 Mid | M9 Forecasting Engine | Planned. Uses time series, evaluation history and uncertainty. |
| P2 Final | M10 Scenario Analysis | Planned. Uses holdings, risk and scenario inputs. |
| P2 Final | M11 Event Memory Monitoring | Planned. Uses normalized events, timelines and monitorable entities/topics. |
| P2 Final | M12 Intelligent Alerts Assistant | Planned. Uses monitoring, relevance and attributable analytics. |

Subscription Plans is a separate working informational enhancement with Free and
Pro Coming Soon. Billing, brokerage, order execution, automatic rebalancing,
custody and guaranteed investment advice are outside scope.

## Architecture and boundaries

- [React web](apps/web) uses TypeScript, Vite, Tailwind, React Router and Chart.js.
  [App routing](apps/web/src/App.tsx) uses the shared session guard.
  [Foundation components](apps/web/src/foundation) include page and filter
  layouts, a keyboard-accessible table, chart and evidence components,
  confidence/status indicators and a synthetic-data badge.
- [Express API](services/api) runs on Node 24.x with Zod validation, pg and exact
  decimal calculations. The browser uses same-origin `/api/v1` with cookies and
  CSRF. [Shared contracts](packages/contracts) define the integrated API shapes.
  [Migrations](database/migrations) 001 and 002 support M1 through M3 and the separate
  subscription catalog. The migrator uses checksums and transactions.
- [FastAPI analytics](services/analytics) on Python 3.13 provides health and
  readiness endpoints. Analytical pipelines, live news ingestion, and M4 through M12
  backend features are pending.
- The protected module directory is available in production. Synthetic previews
  for the foundation and M4 through M6 use Vite `import.meta.env.DEV` lazy imports,
  module-specific typed adapters and explicit preview labels. M4 reads M5's
  canonical article evidence. M6 adds typed event, entity, asset, relation and
  evidence references with optional M4 signals. M4 training/evaluation and M5
  operations are admin-only. M6 is read-only for authenticated users.

## Pakistan-first direction

The target pilot is OGDC, PSO, LUCK, HBL and SYS, with PKR as the proposed new
Pakistani portfolio default, Asia/Karachi calendar handling and KSE-100 as a
benchmark in index points. Preserve the working US/USD implementation and
historical records. The team refinement requires supervisor confirmation where
applicable. Actual PSX daily/intraday usage, permitted publisher data and
Pakistan-specific evaluation labels remain gated. Keep source observations,
general event significance, transmission hypotheses and user-specific relevance
distinct. See the [scope decision](docs/PAKISTAN_MARKET_SCOPE.md) and
[data source registry](docs/DATA_SOURCE_REGISTRY.md).

## Development, security and Git

- Continue the frontend workstream in the isolated `.tmp/frontend-foundation`
  worktree. The primary `feature/p1-pakistan-market-foundation` checkout has
  uncommitted market, currency and dependency changes. Preserve it as found.
- The guarded [local demo](LOCAL_DEMO_SETUP.md) uses an approved loopback
  development database and serves Vite at [localhost:5173](http://localhost:5173).
  Use separate disposable PostgreSQL databases for integration and browser
  testing. Keep development and production credentials private and separate.
- Preserve exact Origin/CORS, CSRF, server authorization and account ownership,
  OAuth PKCE/state/nonce, opaque session tokens, decimal ledger arithmetic and
  provider provenance. Use additive migrations only when authorized, with no
  destructive edits to applied migration files.
- Keep PR #4 draft on the current frontend task branch. Its base is
  `docs/p1-final-preflight` at `48dcfa3`. The active
  [main ruleset](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/rules/24410479) requires a PR, one approval and
  resolved conversations, and blocks deletion and force pushes. Its named
  required-check list was empty at verification. Recheck rules and live CI
  before any release. Merges and deployments require separate owner approval.

## Validation and limitations

At the M6 checkpoint, lint, typecheck, build, 49 web tests, 33 API unit tests,
56 disposable PostgreSQL tests and 15 focused Chromium tests passed locally.
The build excluded preview entry points and fixture markers. See the
[M6 screenshot matrix](docs/ui-evidence/m6-events/README.md) and the detailed
handoff for commands, prior checkpoints and remote job links.

Remote M6 application CI failed on three full-suite browser timeouts, the
dependency audit, and analytics test collection with warnings treated as errors.
Orchestration policy passed. The last npm audit recorded 12 high and one
critical finding in the unchanged frontend lockfile. Keep this distinct from
the separate PSX security work. P1 still has daily/limited market history,
provider quotas, a local outbox for recovery, and unverified production runtime.
The [previous context](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/blob/d9034e085a2515655ad9a36abac0a2631416d83b/PROJECT_CONTEXT.md)
retains older validation snapshots and architectural decisions.
