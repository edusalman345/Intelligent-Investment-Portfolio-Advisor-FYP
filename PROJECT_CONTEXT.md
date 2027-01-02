# IIPA project context

## P1 owner review, 2027-01-02

docs/p1-owner-review on PR #22. Compare 57a5952..HEAD. Start with the
[owner guide](docs/qa/P1_OWNER_TESTING_GUIDE.md) and [blank checklist](docs/qa/P1_OWNER_FEATURE_CHECKLIST.md).
[Traceability](docs/qa/P1_DOCUMENTATION_TRACEABILITY.md), [UI audit](docs/qa/P1_UI_UX_AUDIT.md)
and [issue register](docs/qa/P1_OWNER_ISSUE_REGISTER.md) cover M1 through M6.
Documentation only. The local runtime includes pre-existing unstaged event,
ledger and browser QA work outside this PR. Genuine localhost:5173 is for
authorized viewing. Use 127.0.0.1:55174 for writes on a separate disposable
database with test identities, fixtures and synthetic training. Local access
notes are ignored. Both sites and API health returned 200. Chrome checks
covered 26 states at four widths, practice reset and the worked USD ledger.
No changes to existing databases or UI. Owner verdicts pending. Record issues
before any fixes or further development. No release authorized.

## P1 functional acceptance, 2027-01-02

feature/p1-functional-acceptance stacked on PR #21 at fcd59bc.
Compare fcd59bc..HEAD. [30-feature matrix](docs/P1_FUNCTIONAL_ACCEPTANCE.md)
separates functional acceptance from label studies and source coverage.
Added authenticated observed-date analysis and charts, better matching,
category v2 for new annotations, duplicate guards and metric checks.
No migration or model replacement. Existing v1 annotations preserved.
Earlier full GNews batch produced +100% and 0.67 on eight active dates.
A later provider 429 showed why partial batches must stay separate.
Use the existing authorized local volume directory on API startup.
Cold archive reads returned transient 503 before successful verification.

Local checks passed with ongoing QA changes present. 82 web, 87 API,
5 disposable integration cases, 13 initial Chrome and 6 PSX feature tests.
Initial hosted browser suite failed the final signed-out subscription redirect.
PR #22 now exercises the chart via the existing investor session (12 targeted
cases plus the chart step). Combined Intelligence/subscription checks passed.
No server limits or redirect checks changed.
Pinned PhraseBank rerun matched apart from timing. Lint, build, typecheck
and metric checks passed. Check CI by current SHA before review. Preserve
the remaining uncommitted QA files. No merge or deployment.


## Local GNews integration, 2027-01-02

feature/gnews-local based on PR #20 d18d59e. Compare d18d59e..HEAD.
[Setup and limits](docs/GNEWS_LOCAL.md). Added optional delayed search,
private accounting, transient headline inference and authenticated News
panel. No migrations or persistent third-party content. Live GNews reads verified on localhost. PR #21.
36 distinct articles on 19 observed dates, OGDC 6 and PSO 2. No verified
matches for the other three or complete publication days. See setup link
for verified limits and replay results. No human labels or acceptance upgrades.
Local working tree including separate QA edits passed 82 web, 81 API,
5 targeted disposable PostgreSQL and 12 Chrome tests, build, typecheck,
lint after obsolete globals cleanup, npm audit. GNews fixtures plus separate authenticated live replay.
Separate QA changes remain unstaged including unrelated event matching
hunks. Preserve them. No merge or release.


## P1 independent evaluation, 2027-01-01

Resume in .tmp/integrated on feature/p1-evaluation-packets stacked on
PR #19 at 0194431. Compare 0194431..HEAD. [Review guide](docs/P1_REVIEW.md)
covers five public evidence sheets and a separate restricted volume packet.
No database writes, model refits, grant changes or UI changes. Restarted
the existing local PostgreSQL cluster for read-only evidence checks.
Kept all packets, reviewer files and frozen predictions outside Git.

Working revision added adjudicated-review.py, check-review.py and the
standalone gnews-coverage.mjs probe. All four --verify-only batches aligned.
Blank batches rejected. Existing benchmark matrix arithmetic reproduced.
Offline probe and focused lint passed. No API key configured. No live GNews
coverage, new classification metrics or human decisions inferred.
Await authorized independent submissions. Separate per-case predictions
are unavailable for the historical forests. The volume packet covers the
active robust model only. No acceptance status change or release.

## Previous P1 integrated acceptance, 2026-12-31

Resume in .tmp/integrated on feature/p1-integrated-acceptance, stacked on
draft #18 at 194d86c. Compare 194d86c..HEAD. Both base checks passed.
[Acceptance matrix and demonstration](docs/P1_INTEGRATED.md) cover M1-M6.
Changed the operations contract, admin news panel, scheduled discovery,
issuer index tests and blind packet generator. No new schema, package,
permission, training or archive change. Existing account read-only checks
were separate from disposable financial writes. Restored the local app.

Working revision passed npm run lint, typecheck, build, test (82 web and
73 API), test:db (67) and targeted Chrome (13). Real Chrome verified
seven instruments, five volume charts, historical and delayed data,
issuer links, sentiment and event navigation. Test ledger and watchlist
survived API restart. Valuation used a transient symbol and currency join
between disposable holdings and eligible quotes. The live ledger was empty.
Both scorers rejected blank inputs. Private .tmp/P1-Independent-Review
has reviewer copies, references and adjudication forms. No human metrics.
Next verify draft head CI and reviews, collect independent labels and seek
complete licensed history. Six features remain partial. No merge or deploy.

## Previous M4 and M6 localhost integration, 2026-12-31

Resume in .tmp/integrated on feature/financial-event-intelligence, based on
draft #17 at a8acfb0. Compare a8acfb0..HEAD. Both base checks passed.
See [M4 operations](docs/M4_LOCAL.md) and [M6 evidence](docs/M6_LOCAL.md).
The owner authorized 018 and restricted training. Checked database identity,
migration checksums, disposable replay and private dump readability before
applying 018 twice to the local application. Granted web SELECT and INSERT
on the three new tables only. No changes to PSX storage or prior models.

Changed API evidence extraction, event graph, timestamp lookup, shared
contract, event and news screens, tests and private annotation preparation.
Chrome verified 91 saved classifications, administrator volume training,
activation, rollback, reactivation and restart. The existing five reports
remain separate. Verified all five issuers on event pages, related policy
navigation and 90 events with four visible links. No issuer occurrence
session verified. 21 dated articles, no complete news window.

Working revision passed npm run typecheck, lint, build, test (82 frontend
and 71 API), test:db (67 on disposable PostgreSQL) and analytics pytest
-W error (15). A test that assumed no previous abstentions was corrected
to check against saved predictions. Check hosted runs on the draft head.
Next obtain independent labels for the private .tmp/annotation-packet,
verified history and specialist review. No merge or deployment.

## Previous M5 financial news, 2026-12-31

Resume in .tmp/integrated on feature/pakistan-financial-news based on
draft PR #15 at d07555a. Compare d07555a..HEAD. The base CI passed.
[Sources and restrictions](docs/NEWS_SOURCES.md) and
[review protocol](docs/NEWS_EVALUATION.md) govern the public mode.
The news adapters, M5-specific analysis, shared news contract, React
metadata view and tests changed. No new M4 or M6 capability.

Migration 017 was tested on fresh and repeat disposable migrations, then
applied and replayed on the existing localhost app after a verified dump.
Only SELECT and INSERT granted on news_annotations. No archive changes.
Local authenticated Chrome verified all five issuer filters, metadata,
manual replays and restart persistence. 91 distinct URLs included 60
projects, 20 government updates, one BIS item and ten curated references.
Eight issuer links came from the curated catalog. Replaying 39 inputs
added zero records. No automated issuer feed or announcement approval.
The startup and 15-minute timer passed controlled-clock checks.

Typecheck, lint, build, 82 frontend, 61 API, 66 PostgreSQL, 13 Chrome
and ten packaging checks passed. A reused probe DB failed a fixture count.
Rerunning on a clean disposable DB succeeded. Keep live probes separate.
Review 24 articles and 24 pairs independently before scoring. The local
review folder is ignored. No metrics claimed. Check the latest PR CI and
obtain independent review before any merge. No deployment.

## Previous M1-M3 acceptance, 2026-12-31

Resume in .tmp/integrated on feature/pkr-market-completion, stacked on
PR #14 feature/free-pakistan-sources at ce9ed60. Compare ce9ed60..HEAD.
8e59aff added display and watchlists. Draft PR #15 revision acb851f
adds a separate valuation cutoff. See [checks and recovery](docs/M2_M3_LOCAL_PR.md)
and [market permissions](docs/FREE_MARKET.md). Migration 016 applied twice
successfully with minimum grants after backup. No archive changes.
Normal Chrome login, seven instruments, five delayed equity valuations
with in-memory test holdings, disposable transaction and ownership tests
passed. Existing account had no open positions. Keep quotes and derived
market values transient. No announcement access, deployment or merge.
Chrome observed a scheduled refresh with seven instruments and 25 unique
daily bars. Linux audit flagged ws through 8.23.3 on acb851f. Retest the
latest browser suite and obtain independent review. Both hosted audits
passed on 1c5a79c with ws 8.23.4. A late signed-out redirect failed in
the full suite. PKR browser flows now remount through normal navigation
to avoid redundant session requests. Targeted Chrome checks including
the original subscription redirect passed. Check CI on HEAD.

## Previous localhost source integration, 2026-12-31

Resume in .tmp/integrated on feature/free-pakistan-sources based on PR #13
at 7c84e6f. Compare 7c84e6f..HEAD and inspect local changes separately.
[Delayed market guide](docs/FREE_MARKET.md) and [announcement sources](docs/FREE_NEWS.md)
cover permissions, expiry and tests. See services/api/src/local-sources.ts
and apps/web/src/pages/PakistanSources.tsx. No new migrations, reimport,
valuation or ML permissions. The independently gated announcement feed
remains disabled. The local API reuses the existing application and archive
databases. Existing collection writes only through normal public feed polling.
Do not use the older primary checkout or proposed 003.

Local source checks covered typecheck, lint, build, npm test, authenticated
browser flows and signed-out denial. The moderate dev dependency finding
was addressed by updating the minimatch override and lockfile. Check the
latest CI and obtain human review before any merge. No deployment.
Next work depends on approved company announcement and domestic feed use,
independently labeled data, and permission for any new persistent history.
Keep private runtime evidence and local launcher configuration out of Git.

## Previous M1-M6 integration, 2026-12-29

Resume in .tmp/integrated on feature/psx-m1-m6 stacked on PR #12
at a95c2ee. Draft #13 implements the isolated PKR API at 6f88be6.
Compare 6f88be6..HEAD and check the worktree. Follow-up test coverage
in services/api/test/integration/portfolio.test.ts exercises concurrent
sales, exact cash, reversal rollback, ownership and cross-currency boundaries.
No additional migration or runtime change. The approved ledger convention
keeps externally funded trades separate from explicit cash movements.
Local npm run typecheck, npm run lint, git diff --check and
python tools/psx/check.py --app passed (64 integration and 50 synthetic
checks). Authenticated localhost smoke and signed-out denial checks passed.
CI at 2f2da06 exposed a reset confirmation race. AuthPages.test.tsx now
waits for the successful response UI. All seven focused tests passed locally.
Preserve the primary checkout, reserved 003 and earlier worktrees.
See [integration notes](docs/PSX_M1_M6.md), [local policy](docs/PSX_LOCAL_CUSTODY.md)
and [academic handoff](docs/PSX_ACADEMIC.md). Respect the existing release
and rights window. Keep runtime evidence private. Verify latest branch
CI and obtain independent human database/security review before merge.
No merge, deployment or M7-M9 work.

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
