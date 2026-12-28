# IIPA project context

## M4 to M6 functional checkpoint | 2026-12-28

Resume in `.tmp/m456` on `feature/m4-m6-functional`. Compare `0832768..HEAD`
with [PR #8](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/8) on `feature/psx-c4-integration`.
[Functional handoff](docs/M4_M5_M6_FUNCTIONAL.md) covers all 15 features,
endpoints, commands, source choices, test results and limitations. M5
`16b7215`, M4 `09b9ae0`, M6 `558e214` and integration `c69efc7` add
migrations 006-008, real session-protected screens and synthetic processing.
These supersede the earlier preview descriptions for M4-M6. Follow-up
`ce1d916` fixed a navigation race and duplicate session checks. The shared
resource loader also skips discarded Strict Mode reads. Local full browser
regression passed 58 with one real-provider skip. Server rate limits are unchanged. M7-M12 remain
development previews. Only disposable databases were used. No official
access or persistent migration. Verify the [draft PR #9](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/9)
and latest CI, then obtain independent human SQL and security reviews and
owner approval. Real data rights and labeled evaluation remain open.
Do not merge or deploy without explicit authorization.

## Previous Phase C.4 | Owner approval pending | 2026-12-26

Resume in `.tmp/psx-c4` on `feature/psx-c4-integration`. Compare
`48dcfa3..HEAD` against `docs/p1-final-preflight`. [Draft #8](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/8)
combines #5, #4, #7 and #6. The [integration handoff](docs/PSX_INTEGRATION_HANDOFF.md)
records conflict resolution, commands and results at `05d4890`. Check the
latest PR head and both workflows before any decision. Independent agent
review passed. Human SQL, security and repository review remain outstanding.
No merge, deployment, persistent DB or official intake authorized.

Maintenance includes the [npm fixes](docs/CI_NPM_AUDIT.md) and
[analytics pins](docs/CI_ANALYTICS.md). [C.3](docs/PSX_C3_PREPARATION.md)
adds lifecycle and provisioning checks to the synthetic history foundation.
Keep the original checkpoint edits in `.tmp/psx-c1` and proposed 003 in
the primary checkout untouched. Only disposable databases were tested.

## Earlier frontend checkpoint

Snapshot verified 2026-12-17. The latest application checkpoint is
`1a4fac492a61aabc7c85a49e22365184ac88582e` on `feature/frontend-foundation`.
Phase 10 completed the M12 Intelligent Alerts Assistant development preview.
University UI/UX Documentation and Final Frontend QA is complete. Shared
readable typography and responsive fixes are committed at the checkpoint above.
The [university submission](docs/university-ui-submission/README.md) includes
60 feature IDs, 101 current screenshots, the final QA report and evidence gaps.
Await owner review and a separately assigned task before backend integration. Read [AGENTS.md](AGENTS.md) and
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
| P2 Mid | M7 Impact Relevance Engine | Development preview covering asset mappings, owned sample portfolios, sector hypotheses, historical comparisons and versioned scores. [REL-01 through REL-05 screenshots](docs/ui-evidence/m7-relevance/README.md) |
| P2 Mid | M8 Portfolio Risk Analysis | Development preview covering allocation, concentration, simulated volatility, portfolio exposures and risk indicators. [RISK-01 through RISK-05 screenshots](docs/ui-evidence/m8-risk/README.md) |
| P2 Mid | M9 Forecasting Engine | Development preview covering historical trends, administrator training records, simulated generation, holdout evaluation and uncertainty. [FCST-01 through FCST-05 screenshots](docs/ui-evidence/m9-forecasting/README.md) |
| P2 Final | M10 Scenario Analysis | Development preview for all five scenario features. [SCEN-01 through SCEN-05 screenshots](docs/ui-evidence/m10-scenarios/README.md) |
| P2 Final | M11 Event Memory Monitoring | Development preview for future events, followed companies and topics, evidence timelines and emerging themes. [MEM-01 through MEM-05 screenshots](docs/ui-evidence/m11-memory/README.md) |
| P2 Final | M12 Intelligent Alerts Assistant | Development preview for personalized alerts, preset priorities, evidence-linked detail, scripted assistant and alert history. [ALERT-01 through ALERT-05 screenshots](docs/ui-evidence/m12-alerts/README.md) |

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
  for the foundation and M4 through M12 use Vite `import.meta.env.DEV` lazy imports,
  module-specific typed adapters and explicit preview labels. M4 reads M5's
  canonical article evidence. M6 adds typed event, entity, asset, relation and
  evidence references with optional M4 signals. M4 training/evaluation and M5
  operations are admin-only. M6 is read-only for authenticated users.
- [M7 relevance contracts](apps/web/src/relevance/model.ts) link to exact M6
  event, asset, entity and evidence IDs. The preview joins account-scoped PKR
  sample holdings to supported links and uses preset synthetic scores.
  The holding snapshot and attributable score types can inform M8 and M12.
- [M8 risk contracts](apps/web/src/risk/model.ts) preserve the M2 holding shape
  and M7 sample owner, portfolio, asset, sector and event IDs. The risk baseline
  records priced-portion weights, valuation time, quote coverage and synthetic
  indicators for future M10 scenario views. M8 uses preset volatility values.
- [M9 forecast contracts](apps/web/src/forecasts/model.ts) preserve PSX asset
  IDs, PKR units, model versions, input cutoffs, target sessions, issuance
  timestamps and uncertainty bounds for M10 scenario inputs. The training
  history uses the existing administrator role.

- [M10 scenario contracts](apps/web/src/scenarios/model.ts) retain the owner-scoped M8 baseline, assumptions, coverage and hypothetical results. M12 can reuse these records as attributable inputs.

- [M11 monitoring contracts](apps/web/src/memory/model.ts) join owner-scoped
  sample interests to canonical M6 evidence and available M7 mappings. Theme
  groups retain their contributing events and deduplicated evidence counts.
  New entries stay in memory for the workspace visit. The TRD persistence,
  monitoring jobs and date-change detection remain pending.

- [M12 alert contracts](apps/web/src/alerts/model.ts) link owner-scoped sample
  alerts and deterministic answers to canonical M5/M6 evidence, compatible M7
  assessments and seeded M11 monitoring records. Triage and conversation
  state live for the current workspace visit. Live inference, alert delivery,
  ranking and persistence remain future integration work.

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

## Earlier frontend development, security and Git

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

## Earlier frontend validation and limitations

See the [final QA report](docs/university-ui-submission/QA_REPORT.md) for
verified typography, all 60 feature IDs, screenshot links and hosted checks.
Local lint, typecheck, build, 109 unit tests, 56 database tests, 62 full browser
tests (one real-provider skip), and 58 final capture tests passed. Actual zoom
passed 26 checks at 125% and 200%. Production bundles exclude previews.
See the C.4 handoff for updated audit and analytics results.

Branding, P1 lifecycle and subscription browser timeouts were already present
at the M6 handoff, as were analytics collection failing on an OpenTelemetry
deprecation warning and the npm audit findings in the frontend lockfile
(one moderate, 12 high and two critical in the M12 audit). P1 still has daily/limited market history, provider
quotas, a local outbox for recovery, and unverified production runtime.
The [previous context](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/blob/d9034e085a2515655ad9a36abac0a2631416d83b/PROJECT_CONTEXT.md)
retains older validation snapshots and architectural decisions.
