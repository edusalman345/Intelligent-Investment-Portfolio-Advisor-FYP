# IIPA project context

## Current task, 2026-12-29

Resume in .tmp/academic on feature/local-psx-academic. Draft #10 baseline
6b336bc. Compare b3a4350..HEAD and inspect working changes. See the
[archive handoff](docs/PSX_ACADEMIC.md) for policy f6da969, application
c41b8e8, tests b3a4350 and validation. Local encryption is optional subject
to the grant. Only generated PSX data was exercised on disposable clusters.
The public financial sentiment benchmark and World Bank smoke were repeated.

Next verify the stacked draft and checks. Resolve [C.3 intake approvals](docs/PSX_C3_PREPARATION.md#conditions-before-any-official-dry-run)
before accessing official files. The official importer and ML eligibility
projection remain unimplemented. Keep the primary edits, proposed 003,
all worktrees and persistent databases intact. No M7-M9, merge or deployment.

## Previous public-data checkpoint

See the [benchmark results](docs/REAL_DATA_CHECKPOINT.md) and
[source setup](docs/NEWS_SOURCES.md). Earlier next-task notes are historical.

## Functional checkpoint | 2026-12-28

Resume in `.tmp/m456` on `feature/m4-m6-functional`. [Draft PR #9](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/9)
targets [#8](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/8) at `0832768`. Its verified application HEAD was
[`251ad56`](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/commit/251ad567e9a47bb5ca3c4531486bb9be4175c519)
before this documentation update. All 15 M4-M6 features work on synthetic
inputs. [Functional handoff](docs/M4_M5_M6_FUNCTIONAL.md) records the
feature checks, API routes, algorithms, migrations 006-008 and passing
[CI evidence](docs/M4_M5_M6_FUNCTIONAL.md#verification).

**Next task** is M7 Impact Relevance, M8 Portfolio Risk Analysis and M9
Forecasting functional implementation. They remain development previews.
Start with the [session guide](docs/CODEX_START_HERE.md) and wait for task
authorization. Preserve M1-M6, all worktrees, proposed 003 and the three
uncommitted C.3 branch edits in `.tmp/psx-c1`. Keep M10-M12 gated.

Only disposable databases were tested. Live feeds, written data rights,
ML eligibility and independent evaluation remain open. Follow the
[PSX handoff](docs/PSX_INTEGRATION_HANDOFF.md) and [C.3 gates](docs/PSX_C3_PREPARATION.md).
No official files, persistent databases, merge or deployment authorized.
Human SQL, security and repository reviews remain outstanding.
Preserve exact Origin/CORS, CSRF, server authorization and account ownership,
OAuth PKCE/state/nonce, opaque sessions, decimal arithmetic and provenance.
Keep secrets out of Git and use additive migrations only. Recheck live
protections before release. See [repository instructions](AGENTS.md).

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
| P1 Final | M4 ML Intelligence Engine | Synthetic sentiment, anomalies, trends, training and evaluation with reviewed activation. |
| P1 Final | M5 Financial News Processing | Synthetic source adapters, scheduled and manual collection, categories, deduplication and metadata. |
| P1 Final | M6 Event Detection Engine | Persisted event identification, classification, entities, significance and relations from synthetic news. |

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
- [Python analytics](services/analytics) provides FastAPI health and readiness.
  Express runs M4 as a bounded Python process. M4 and M6 consume canonical M5
  reports. The private history view does not grant ML eligibility.
- The authenticated directory opens `/intelligence`, `/news` and `/events`
  using shared contracts and same-origin API calls. Model management and news
  operations require an administrator. Events are read-only. Foundation and
  M7-M12 previews remain development-only. Their sample IDs are separate
  from the persisted M6 graph.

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

## Earlier evidence

[Frontend handoff](docs/FRONTEND_HANDOFF.md) and [university QA](docs/university-ui-submission/QA_REPORT.md)
document the prototype baseline. [C.4 integration](docs/PSX_INTEGRATION_HANDOFF.md)
records prior maintenance and migration evidence. Use PR #9 for current checks.
