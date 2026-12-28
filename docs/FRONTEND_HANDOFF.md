# IIPA frontend handoff

## Functional update | 2026-12-28

[Draft #9](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/9) at application revision `251ad56` connects
`/intelligence`, `/news` and `/events` to authenticated APIs with synthetic
data, persisted results and loading, empty, error and unavailable states.
See the [functional handoff](M4_M5_M6_FUNCTIONAL.md) for all 15 features,
controls and test evidence. M7-M9 are the next functional task. Their
preview records use example IDs and cannot stand in for persisted evidence.
Use the [startup guide](CODEX_START_HERE.md) for current work.

## Historical prototype notes

**2026-12-26 | Phase C.1 task branch.** The standalone
[synthetic historical foundation](PSX_SYNTHETIC_FOUNDATION.md) is based on the
frontend checkpoint at `042ed02`. It adds no UI routes or real market data.
Keep generic USD routes and development previews isolated. Do not initialize
historical assets through provider refresh or use them as current quotes.
The following frontend checkpoint remains specific to PR #4.

Verified 2026-12-17. Start with the [compact session guide](CODEX_START_HERE.md)
and [project context](../PROJECT_CONTEXT.md). This document records the university frontend QA checkpoint and the boundaries for future work.

## A. Current development state

| Item | Verified value |
| --- | --- |
| Repository | [Intelligent Investment Portfolio Advisor FYP](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP) |
| Active branch | `feature/frontend-foundation`, in the isolated `.tmp/frontend-foundation` worktree |
| Latest application commit | [`1a4fac492a61aabc7c85a49e22365184ac88582e`](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/commit/1a4fac492a61aabc7c85a49e22365184ac88582e), University typography and responsive presentation |
| Frontend base | `48dcfa39855d70cc3a8172a2efc015a25939ba6c` on `docs/p1-final-preflight` |
| Pull request | [#4](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4), open draft from `feature/frontend-foundation` into `docs/p1-final-preflight`. Unmerged. Verify the current head after this documentation update. |
| Working tree | Frontend worktree was clean and matched draft PR #4 at the M12 follow-up checkpoint (`961609a`) before final QA. |
| Other checkout | Primary worktree on `feature/p1-pakistan-market-foundation` at `48dcfa3`, with uncommitted PSX/PKR UI, contracts, portfolio and market API work, dependency changes and tests. It also contains an untracked proposed migration 003, a local Proposal PDF and editor files. Preserve them in place. |
| Release | No merge or deployment performed by the frontend workstream. The active production revision and runtime were outside this verification. See the [EC2 runbook](../deploy/ec2/README.md) for recorded deployment procedures. |

Completed in order: Phase 1 shared foundation (`cd32bc1`), Phase 2 M5 Financial
News (`b934825`), Phase 3 M4 ML Intelligence (`e83b205`), Phase 4 M6 Event
Detection (`d9034e0`), Phase 5 M7 Impact Relevance (`1f6c9fb`), Phase 6 M8
Portfolio Risk Analysis (`c5c1c20`), Phase 7 M9 Forecasting Engine (`2b7b4d1`), Phase 8 M10 Scenario Analysis, Phase 9 M11 Event Memory Monitoring and Phase 10 M12 Intelligent Alerts Assistant.
M1 through M3 and the separate Subscription Plans enhancement were working
before these frontend phases. All 12 module designs are covered by the final audit; refer to the feature-level evidence matrix for exact gaps.

## B. Frontend architecture

| Location | Responsibility |
| --- | --- |
| [App.tsx](../apps/web/src/App.tsx) | Browser router, authenticated workspace, mobile sidebar and development-only route entry points. |
| [auth.tsx](../apps/web/src/auth.tsx), [api.ts](../apps/web/src/api.ts) | Session context and same-origin API transport. Existing auth redirects, cookie handling and CSRF remain authoritative. |
| [pages/](../apps/web/src/pages) | Working dashboard, authentication, portfolios, watchlists, markets, settings and subscription screens. |
| [styles.css](../apps/web/src/styles.css), [ui.tsx](../apps/web/src/ui.tsx), [charts.tsx](../apps/web/src/charts.tsx) | Existing IIPA visual tokens and responsive workspace styling, base UI primitives and Chart.js visualizations. |
| [foundation/](../apps/web/src/foundation) | Grouped module directory, shared layout, selectors, financial metrics, data tables, filters, charts, status/confidence, evidence, resource states and synthetic-data badge. The feature index lists all 60 approved features. |
| [news/](../apps/web/src/news), [intelligence/](../apps/web/src/intelligence), [events/](../apps/web/src/events), [relevance/](../apps/web/src/relevance), [risk/](../apps/web/src/risk), [forecasts/](../apps/web/src/forecasts), [scenarios/](../apps/web/src/scenarios), [memory/](../apps/web/src/memory), [alerts/](../apps/web/src/alerts) | Module screens, typed models, deterministic fixture adapters and contract tests. |
| [test configuration](../playwright.config.ts), [browser specs](../tests/e2e), [UI evidence](ui-evidence) | Disposable database guards, scoped browser coverage, and desktop/mobile screenshots. |

Use the existing forest-colored workspace, neutral panels, native labeled
controls, visible focus and responsive layouts. Keep module navigation in the
protected `/modules` directory. Use the same route structure for preview
navigation and deep links. The directory remains in production with unfinished
modules marked as planned. In Vite development it links to the foundation
preview (`/modules/preview`), M5 (`/news`), M4 (`/intelligence`), M6
(`/events`), M7 (`/relevance`), M8 (`/risk`), M9 (`/forecasts`), M10 (`/scenarios`), M11 (`/monitoring`) and M12 (`/alerts`). The session guard redirects anonymous visitors to sign-in.
M5 `/news/operations` and M4 `/intelligence/runs` and
`/intelligence/evaluation` restrict access to `ADMIN`, as does M9 `/forecasts/training`. M6 overview, feed and
detail and the M7 and M8 views are read-only for signed-in investors and
administrators. These preview
guards do not establish authorization for future server endpoints.

The app lazy-imports each preview behind `import.meta.env.DEV` and gates its
directory link. Keep fixture imports local to development entry points or other
development-only adapters. Inject the adapter into screens and reuse the
foundation's loading, error and empty patterns. Preview data comes from
deterministic local fixtures and requests no unfinished API endpoints. The
production bundle check at M12 verified core routes and excluded preview links,
module-specific styles, and fixture markers.

### Evidence and identifiers

- **M5 supplies canonical news.** Use [ArticleEvidence](../apps/web/src/foundation/articleEvidence.ts)
  to keep stable article/group IDs, publication time, source and canonical
  route. Duplicate reports point to the canonical article and retain source
  provenance. Publication, discovery and collection timestamps are distinct.
- **M4 adds signals.** Its adapter consumes the M5 feed and emits sentiment,
  anomaly and trend records. Article links preserve IDs. Market observations
  record source and timestamp. Model comparisons require matching feature,
  evaluation split, date window and metric set.
- **M6 composes evidence.** [Event model](../apps/web/src/events/model.ts)
  holds stable events, entity IDs, asset mappings, article/signal/observation
  references and typed relations. M4 signals are optional. M6 points to
  canonical M5 articles and can deep-link to the selected M4 signal. Preserve
  source cutoffs, repeated coverage, ambiguity and missing inputs.
- **M7 adds scenario mappings and relevance.** The
  [M7 model](../apps/web/src/relevance/model.ts) keeps M6 event and evidence
  IDs. Sample holding snapshots use the M2 holding shape with PKR values,
  coverage and timestamps. Portfolio relevance is scoped by owner, portfolio
  and event. General event significance remains a separate M6 assessment.
  Use the holding snapshot type for M8 considerations and the score identity,
  version and evidence fields for future M12 consumers.
- **M8 adds a scoped risk baseline.** The [risk model](../apps/web/src/risk/model.ts)
  records quote and valuation timestamps, priced positions, sector exposure,
  observation coverage and indicator definitions. It can inform M10 scenario
  comparison. The M8 fixture uses the M7 holdings and event IDs, the M3-style
  OGDC example is a separate history reference, and the M2 Portfolios link
  opens the real portfolios directory through its existing API.
- **M9 adds versioned forecast inputs.** The [forecast model](../apps/web/src/forecasts/model.ts)
  links stable PSX IDs, PKR closes, observation and issuance times, forecast
  targets, results and interval availability. Compatible evaluations share the
  same asset, horizon, holdout, issuance times, actuals and metrics. M10 can
  use these contracts alongside the M8 baseline. M9 links to the earlier OGDC
  market example and shares run details with M4.

## C. Completed module coverage and checks

### University frontend QA checkpoint

The evaluation panel requested increased UI font sizes. Shared CSS tokens now
set body, controls, navigation and financial values to 16px, headings to
28–32px for pages and 22px for sections, and chart/supporting text to 14px.
Responsive wrapping, scrollable tables and navigation, drawer keyboard focus,
chart tick spacing and contrast were corrected.

- [University submission](university-ui-submission/README.md) and
  [60-feature coverage matrix](ui-evidence/ALL_MODULES_COVERAGE.md).
- [Screenshot index](ui-evidence/UNIVERSITY_SCREENSHOT_INDEX.md) and
  [QA report](university-ui-submission/QA_REPORT.md) contain the actual current
  outcomes, evidence limitations and previous-versus-updated typography.
- Local Node 24.22.1 lint, typecheck, build and 109 unit tests passed. The
  production scan excluded development previews. All 56 PostgreSQL tests
  passed and the full local Chrome suite had 62 passes and one real-provider
  fixture-mode skip. The three historical browser timeouts passed locally
  after the responsive fixes. The final recapture passed 58 tests and refreshed 91 module images. Ten additional zoom captures bring the index to 101 PNGs.
- Actual browser zoom was verified at 125% and 200% for 26 screen/modal checks
  with no page-level horizontal overflow. Nine preview catalog links and exact
  M6/M7 and M12/M11 links passed separate navigation checks.
- M1–M3 continue using working USD application functionality and fixture-mode
  captures. M4–M12 remain development-only previews. No API rules, database,
  dependency or deployment changes were made. Do not start integration until
  the owner assigns a separately approved task.


| Area | Coverage and evidence |
| --- | --- |
| M1 Authentication | Registration, email and Google sign-in/linking, recovery, account and session controls. Role checks and revocation have API and integration coverage. Recovery uses a private local outbox. [P1 validation](p1-validation.md) |
| M2 Portfolio Management | Creates, edits and archives USD portfolios. Decimal transaction replay handles fractional trades, cash and reversals. Holdings/valuation use eligible cached observations, with provenance and missing/stale states. Watchlists are owner-scoped. [P1 acceptance](p1-real-world-acceptance.md) |
| M3 Market Data Management | US/USD discovery and Alpha Vantage daily OHLCV, quote/volume display, admin refresh/diagnostics, and validation, cooldown and quota safeguards. Earlier real-provider browser evidence covers five symbols. [P1 real-data captures](ui-evidence/p1-real-2026-10-27) |
| Subscription Plans | Protected informational Free and Pro Coming Soon catalog. No checkout or entitlement changes. [Subscription captures](ui-evidence/subscription-2026-10-27) |
| M4 ML Intelligence | Six views for overview, sentiment, market/news anomalies, activity trends, training runs and evaluation. Simulated results, abstention, M5 article evidence, and compatible holdout comparisons. [M4 screenshots](ui-evidence/m4-intelligence) |
| M5 Financial News | Filtered news feed, canonical article detail, related PSX assets, duplicate grouping and admin operations with simulated collection runs. [M5 screenshots](ui-evidence/m5-news) |
| M6 Event Detection | Overview, filtered feed and detail covering all five EVENT features. Exact M4/M5 links, PKT date filtering, detected and uncertain entities, five-factor simulated significance and reciprocal timeline navigation. [M6 screenshot coverage matrix](ui-evidence/m6-events/README.md) |
| M7 Impact Relevance | Overview and all five REL features. Inspect direct and indirect PSX links, session-scoped portfolio holdings and scores, sector directions, earlier events and score factors. [M7 screenshot coverage matrix](ui-evidence/m7-relevance/README.md) |
| M8 Portfolio Risk Analysis | Overview and all five RISK features. Inspect allocation, concentration, preset volatility, exposure comparisons and documented indicators. [M8 screenshot coverage matrix](ui-evidence/m8-risk/README.md) |
| M9 Forecasting Engine | Overview and all five FCST features. Inspect synthetic closes, administrator training records, forecast generation, matched evaluation and interval reporting. [M9 screenshot coverage matrix](ui-evidence/m9-forecasting/README.md) |
| M10 Scenario Analysis | Overview and all five SCEN features. [M10 screenshot coverage matrix](ui-evidence/m10-scenarios/README.md) |
| M11 Event Memory Monitoring | Saved events, company and topic monitoring, chronological evidence and emerging themes. [M11 screenshot coverage matrix](ui-evidence/m11-memory/README.md) |
| M12 Intelligent Alerts Assistant | Inbox, prioritization, evidence detail, scripted chat and local alert history. [M12 screenshot coverage matrix](ui-evidence/m12-alerts/README.md) |

### M12 validation

Scope follows Proposal Table 1 and p. 13, PRD §6.12 and the TRD module
matrix. Independent source and security review passed after fixes to citation
keys, answer prerequisites and conversation scrolling.

- ALERT-01 shows portfolio, watchlist and monitor alerts with combined priority,
  category, portfolio and status filters.
- ALERT-02 displays preset tiers, recency within ties, unavailable assessments,
  supporting factors, M6 significance and M7 portfolio relevance.
- ALERT-03 separates observations, simulated assessments and uncertainty.
  Detail pages show conflicting, stale and insufficient evidence and link to
  compatible exact M5, M6, M7 and M11 fixtures.
- ALERT-04 lets users select or start a conversation, send sample questions
  and inspect cited scripted answers. Unsupported and insufficient-evidence
  questions have explicit outcomes.
- ALERT-05 keeps local read and dismiss timestamps in filterable history and
  retains archived and unavailable portfolio labels.

| Command or check | Outcome |
| --- | --- |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Passed on Node 24.22.1. Core routes remain in the production bundle. M12 preview paths, link, styles and fixtures are excluded. |
| `npm.cmd test` | Passed 76 web and 33 API unit tests, including four M12 model tests and two resource/scope view tests. |
| `npm.cmd run test:db` | Passed all 56 integration tests on disposable PostgreSQL 16. |
| Focused Playwright | Seven M12 and 51 existing foundation/M4–M11 checks passed in Chrome using a separate disposable browser database. M12 made zero unexpected API requests. [Nine desktop and mobile captures](ui-evidence/m12-alerts/README.md) |
| `npm.cmd audit --audit-level=moderate --json` | Failed with 15 entries (one moderate, 12 high, two critical). Dependency manifests and lockfile match the M11 baseline. |
| Hosted baseline on `2137218` | [Policy check](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49879925403) passed. [PR application CI](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49879925460) and [push application CI](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49879909557) failed. PR logs show 51 browser passes, three legacy browser timeouts and one fixture-mode skip, the OpenTelemetry collection warning, and the audit advisories. [Latest draft PR checks](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4/checks) |

```powershell
$env:IIPA_M12_SCREENSHOTS = '1'
npm.cmd run test:e2e -- --config .tmp/m9.playwright.config.ts tests/e2e/alerts.spec.ts --global-timeout=180000
Remove-Item Env:IIPA_M12_SCREENSHOTS
npm.cmd run test:e2e -- --config .tmp/m9.playwright.config.ts tests/e2e/memory.spec.ts tests/e2e/scenarios.spec.ts tests/e2e/forecasts.spec.ts tests/e2e/risk.spec.ts tests/e2e/relevance.spec.ts tests/e2e/events.spec.ts tests/e2e/intelligence.spec.ts tests/e2e/news.spec.ts tests/e2e/foundation.spec.ts --global-timeout=240000
```

The hosted M12 checkpoint `728b3ac` passed the
[policy check](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49982453670).
Both [PR CI](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49982453842)
and [push CI](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49982446618)
failed. All seven M12 browser cases passed on the PR run. Its full browser
suite reported 57 passes, four failures and one fixture-mode skip: branding,
P1 lifecycle, subscription and the foundation API-traffic assertion. The
foundation test had started recording immediately after navigation appeared
during registration, before dashboard data requests completed. The follow-up
waits for the loaded dashboard before starting the same zero-request assertion.
The local isolated Chrome rerun passed all eight foundation/M12 tests with
the corrected test boundary. The audit and analytics warning reproduced.
The follow-up revision's hosted status is tracked in draft PR #4.
The ignored Playwright override isolates ports and disposable databases. Alert
and chat changes reset on leaving or reloading the preview. The examples cover
preset priority and scripted explanations. Real ranking, delivery, storage
and inference remain future integration work. Reverting the M12 application
commit removes the preview without a database rollback.

### M11 validation

Scope was checked against the Proposal Table 1 and p. 13, PRD §6.11 and TRD
module matrix and §10. Independent source and security review passed after
adding inline provenance, consistent validation and event status labels.

- MEM-01 saves/removes a dated or undated event with notes, status, preference
  and an optional eligible M6 reference.
- MEM-02 follows and unfollows catalog companies independently of watchlists.
- MEM-03 accepts user-defined keywords or phrases, reports match reasons and
  handles duplicates and empty results.
- MEM-04 filters the saved-item timeline and preserves chronology, uncertainty,
  canonical evidence, source timestamps and exact M6/M7 references.
- MEM-05 shows sample theme groups with contributing events, evidence counts,
  observation windows, matched interests and limited-evidence states.

| Command or check | Outcome |
| --- | --- |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Passed on Node 24.22.1. Core routes are present in production assets. The M11 preview route, styles, link and fixtures are excluded. |
| `npm.cmd test` | Passed 70 web and 33 API unit tests, including five M11 model tests. |
| `npm.cmd run test:db` | Passed all 56 integration tests on disposable PostgreSQL 16. |
| Focused Playwright | Passed six M11 and 45 existing foundation/M4–M10 checks in Chrome using a separate disposable browser database. M11 made zero unexpected API requests. [Desktop and mobile captures](ui-evidence/m11-memory/README.md) |
| `npm.cmd audit --audit-level=moderate --json` | Failed with 15 entries (one moderate, 12 high and two critical) on the inherited dependency tree. |
| Hosted checks | M10 policy passed and application CI failed before M11 began. Check [draft PR #4](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4/checks) for the latest head. |

```powershell
$env:IIPA_M11_SCREENSHOTS = '1'
npm.cmd run test:e2e -- --config .tmp/m9.playwright.config.ts tests/e2e/memory.spec.ts --global-timeout=180000
Remove-Item Env:IIPA_M11_SCREENSHOTS
npm.cmd run test:e2e -- --config .tmp/m9.playwright.config.ts tests/e2e/scenarios.spec.ts tests/e2e/forecasts.spec.ts tests/e2e/risk.spec.ts tests/e2e/relevance.spec.ts tests/e2e/events.spec.ts tests/e2e/intelligence.spec.ts tests/e2e/news.spec.ts tests/e2e/foundation.spec.ts --global-timeout=240000
```

The ignored Playwright override isolates ports and databases. Omit it when the
standard ports are available and the repository test configuration is set up.
Monitor changes reset when the user leaves the preview or reloads. Manually
named future events without an M6 reference have an empty sample timeline.
Theme memberships and evidence are synthetic, with rules for matching interests
and counting canonical references. Scheduled jobs, date-change detection, live
ingestion and persistence are future integration work. Revert the M11 application
commit to remove the preview. No migrations, configuration or deployment changes
are needed.

### M10 validation

The scope follows Proposal, PRD section 6.10 and the TRD module matrix. Source
and security review passed. M10 consumes the owner-scoped M8 sample baseline,
including M2 holding identities, M3-style quote provenance, and M7 event
references where a supported exposure exists. The typed result preserves the
baseline and assumptions for future M12 use. Fixture values require an exact
sample baseline and assumption set. Session runs stay in memory and can be
reopened or rerun from their saved assumptions.

| Command or check | Outcome |
| --- | --- |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Passed on Node 24.23.0. Production assets retain the core pages and catalog while excluding the M10 route, link, styles and fixtures. |
| `npm.cmd run test` | Passed 65 web and 33 API unit tests. M10 covers assumption validation, ownership, preset matching and unavailable coverage. |
| `npm.cmd run test:db` | Passed all 56 integration tests on disposable PostgreSQL 16. |
| Focused Playwright command below | Passed 31 tests including six M10 cases and 25 forecasting, relevance, risk and foundation regressions. No unexpected preview API calls occurred. [Ten desktop and mobile captures](ui-evidence/m10-scenarios/README.md) |
| `npm.cmd audit --audit-level=moderate --json` | Failed with 14 advisories (one moderate, 12 high and one critical) on the dependency tree inherited from M9. |

```powershell
$env:IIPA_M10_SCREENSHOTS = '1'
npm.cmd run test:e2e -- --config .tmp/m9.playwright.config.ts tests/e2e/scenarios.spec.ts tests/e2e/risk.spec.ts tests/e2e/forecasts.spec.ts tests/e2e/relevance.spec.ts tests/e2e/foundation.spec.ts --global-timeout=180000
```

The ignored local Playwright config maps alternate ports and uses a separate
disposable browser database. With the default ports free, omit the config
override. Revert the M10 application commit to remove the scenario preview.
The [M9 baseline CI](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49866511223)
passed all nine Forecasting tests with three browser failures outside M9,
one fixture-mode skip and the OpenTelemetry and audit failures. See
[draft PR checks](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4/checks)
for the current application revision.

### M9 validation

The M9 scope was checked against Proposal pp. 12–13, PRD section 6.9
and the TRD module matrix. Independent source and security review passed.
The current fixtures use daily PKR closes, one- and two-session forecast
examples, and fixed illustrative estimates. Training cutoffs, evaluation
issuance, realized closes and interval availability are recorded separately.

| Command or check | Outcome |
| --- | --- |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Passed on Node 24.23.0. Production assets retain the core routes and module catalog and exclude M9 routes, links, styles and fixture markers. |
| `npm.cmd run test` | Passed 63 web and 33 API unit tests. Five new M9 cases exercise chronology, compatibility, missing data, simulated outcomes and authorization. |
| `npm.cmd run test:db` | Passed all 56 tests on fresh disposable PostgreSQL 16, including account scope and fresh/repeat migration checks. |
| Focused Playwright command below | Passed all 39 tests including nine M9 tests and 30 checks across M4 through M8 and the foundation. The M9 preview issued zero unexpected API requests. [Eleven desktop and mobile captures](ui-evidence/m9-forecasting/README.md) |
| `npm.cmd audit --audit-level=moderate --json` | Failed with 14 entries (one moderate, 12 high and one critical). The lockfile and dependency manifests match the M8 baseline. Npm now reports an additional [semver advisory](https://github.com/advisories/GHSA-rfgr-cjwv-66j6). |

```powershell
$env:IIPA_M9_SCREENSHOTS = '1'
npm.cmd run test:e2e -- --config .tmp/m9.playwright.config.ts tests/e2e/forecasts.spec.ts tests/e2e/risk.spec.ts tests/e2e/relevance.spec.ts tests/e2e/events.spec.ts tests/e2e/intelligence.spec.ts tests/e2e/news.spec.ts tests/e2e/foundation.spec.ts --global-timeout=180000
```

The ignored local Playwright config uses alternate Vite and API ports. Omit
`--config` when the default ports are free. Integration and browser suites
used separate disposable loopback databases. See [draft PR checks](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4/checks)
for the hosted full-suite results. Reverting the M9 application commit removes
the preview and restores the earlier M4 run component placement. The phase
introduces only frontend fixtures and interface changes.

### M8 validation

The M8 scope was checked against Proposal p. 12, PRD section 6.8 and the TRD
module matrix. Independent source and security review passed after clarifying
price coverage, OGDC evidence attribution and volatility window semantics.
Volatility displays a selected range of a preset daily series. Allocation and
concentration identify priced-portion shares and omit unsupported total
portfolio metrics.

| Command or check | Outcome |
| --- | --- |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Passed on Node 24.23.0. The production bundle excludes M8 routes, links, styles and fixtures. The existing M2 allocation chart and core routes remain present. |
| `npm.cmd run test` | Passed 58 web and 33 API unit tests, including five M8 tests for data provenance, scoping, partial pricing and resource states. |
| `npm.cmd run test:db` | Passed all 56 PostgreSQL tests on a fresh disposable PostgreSQL 16 cluster, including cross-account authorization and fresh/repeat migration checks. |
| Focused Playwright command below | Passed all 30 tests including eight M8 tests and 22 checks across M4 through M7 and the foundation. The M8 preview made zero unexpected requests. Its M2 link used the existing portfolios read when followed. [Eleven desktop and mobile screenshots](ui-evidence/m8-risk/README.md) |
| `npm.cmd audit --audit-level=moderate --json` | Failed with the same 13 advisories as M7, including 12 high and one critical, in the existing dependency tree. |

```powershell
$env:IIPA_M8_SCREENSHOTS = '1'
npm.cmd run test:e2e -- --config .tmp/m8.playwright.config.ts tests/e2e/risk.spec.ts tests/e2e/relevance.spec.ts tests/e2e/events.spec.ts tests/e2e/intelligence.spec.ts tests/e2e/news.spec.ts tests/e2e/foundation.spec.ts --global-timeout=180000
```

The ignored local Playwright config uses alternate Vite/API ports. Omit
`--config` when the default ports are free. The browser and database suites
used separate disposable loopback databases. Local browser validation was
focused. See [PR #4 checks](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4/checks)
for the hosted full run and inherited failures. Revert the M8 application
commit to remove the preview and shared chart presentation changes. Database
changes, risk computation services and deployment are outside this phase.

### M7 validation

The M7 scope was checked against Proposal p. 12, PRD §6.7 and the TRD
module matrix. Source and security review passed after corrections to evidence
wording and owner-scoped score lookups. The final Windows run used Node 24.23.0
and local Chrome.

| Command or check | Outcome |
| --- | --- |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Passed. A production bundle scan found no M7 route, module link, styles or fixture markers. The core routes and module catalog were present. |
| `npm.cmd run test` | Passed 53 web and 33 API unit tests. M7 coverage includes deterministic evidence, viewer scope, filtered relationships, loading, error, retry and empty results. |
| `npm.cmd run test:db` | Passed all 56 tests on fresh disposable PostgreSQL 16, including ownership and fresh/repeat migration checks. Two earlier runs passed 54 and 50 tests, respectively, with statement timeouts. The final test-only cluster disabled disk flushes and synchronous commit to avoid those stalls. |
| Focused Playwright command below | Passed all 22 tests across M7 (7), M6 (5), M4 (5), M5 (4) and the foundation (1). The M7 tests observed zero API requests beyond the allowed session read. [Desktop and mobile evidence](ui-evidence/m7-relevance/README.md) |
| `npm.cmd run test:e2e -- --config .tmp/m7.playwright.config.ts --global-timeout=280000` | Earlier in the M7 session, the full suite reported 22 passed, three legacy timeouts and one real-provider case skipped in fixture mode. See the failures below. The latest M7 source was rerun with the focused command. |
| `npm.cmd audit --audit-level=moderate --json` | Failed with 13 affected entries (12 high, one critical) in the unchanged dependency tree. |

```powershell
$env:IIPA_M7_SCREENSHOTS = '1'
npm.cmd run test:e2e -- --config .tmp/m7.playwright.config.ts tests/e2e/relevance.spec.ts tests/e2e/events.spec.ts tests/e2e/intelligence.spec.ts tests/e2e/news.spec.ts tests/e2e/foundation.spec.ts --global-timeout=180000
```

The ignored local Playwright config inherited the checked-in settings and
used alternate Vite/API ports to leave the existing demo running. With the
standard development ports free, omit the `--config` option. The browser and
database suites used distinct disposable loopback databases. M7 changes only
the development frontend, tests and documentation. Its rollback is a revert
of the M7 application commit. Backend services, migrations, dependencies and
deployment configuration are outside this phase.

### M6 validation

At `d9034e0` the Windows local validation used Node 24.23.0. Workspace lint,
typecheck and build passed. `npm test` passed 49 web and 33 API unit tests.
`npm run test:db` passed 56 tests on disposable PostgreSQL, including
cross-user authorization. The following focused Chromium command passed all
15 tests (M6 5, M4 5, M5 4, foundation 1). Preview specs permitted the
session request and observed zero unexpected API calls. Independent source
re-review, staged whitespace and tracked credential filename checks passed.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:db
npm.cmd run test:e2e -- tests/e2e/events.spec.ts tests/e2e/intelligence.spec.ts tests/e2e/news.spec.ts tests/e2e/foundation.spec.ts --global-timeout=120000
```

Use distinct disposable databases for `TEST_DATABASE_URL` and browser
`DATABASE_URL`, each with its required test naming. Use Node 24.x. The local
Chrome run used `E2E_BROWSER_CHANNEL=chrome` in fixture mode. Stop a running
local demo before a Playwright run if it owns ports 5173 or 3001. Verify a
process belongs to your task before stopping it. For a demo use the
[guarded launcher](../LOCAL_DEMO_SETUP.md) with private local configuration,
rather than seeding the development database with test data.
On 2026-12-15 the development URL `http://localhost:5173/events` and API
readiness at `http://127.0.0.1:3001/ready` returned HTTP 200. Sign-in is
required to view the event workspace. Recheck before relying on live local state.

## D. Current problems

### Inherited CI failures

On 2026-12-15 both the [M6 PR run](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49445320044) and
[M6 push run](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49445310841) concluded **failure**.
The [Orchestration Policy Check](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49445319838) passed.
The app jobs and logs showed the following results.

| Job | Verified result |
| --- | --- |
| PostgreSQL and browser | Database step completed. Full browser suite reported 15 passes, 3 timeouts and 1 skip. The timed-out specs were branding (45 s), P1 lifecycle (120 s) and subscription (45 s). The real stored-data spec skipped in fixture mode. The foundation and M4 through M6 tests passed. [PR job](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49445320044/job/152204851328) |
| Analytics | `python -m pytest -W error` stopped during health-test collection on the `opentelemetry._logs` deprecation warning. Subsequent lint, audit and wheel steps did not establish a passing result in that job. [PR job](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49445320044/job/152204851673) |
| Windows quality | Lint, typecheck, unit tests and build reached the audit step. The explicit npm audit failed and reported 13 findings. [PR job](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49445320044/job/152204851743) |
| Ubuntu quality | Cancelled. The run did not establish a Linux quality pass. [PR job](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49445320044/job/152204851851) |

Earlier Windows full-suite attempts recorded branding/teardown timeouts.
The focused local M6 run excluded the legacy specs. The underlying causes of
the legacy browser timeouts have not been established. The M6 local
`npm audit --audit-level=moderate --json` also exited 1, with 12 high and
one critical affected entries. These include `cross-spawn` (critical),
`minimatch`, React Router, `ws`, ESLint and TypeScript ESLint dependents.
Use fresh audit output for any dependency remediation. Preserve the existing
CI checks and report cancellation or skipped steps separately.

The [PR app run for the pre-M7 handoff](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49447925056)
at `1064b5c` reproduced the three browser timeouts, the analytics collection
warning and the dependency audit failure. Its
[policy run](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49447925047)
passed. The local M7 full browser run reproduced the legacy failures. In the
branding and lifecycle cases, Playwright resolved Sign out but reported it
outside the viewport after resizing. The subscription case timed out with the
portfolio page rendered. Shared sidebar behavior and the legacy specs are
outside this phase. See [PR #4 checks](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4/checks)
for the current PR revision.

The [verified M7 app run](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49457631345)
at `538a4b9` passed 56 database checks and all seven M7 tests. The complete
browser run reported 22 passes, three inherited timeouts and one real-provider
skip in fixture mode. The audit and analytics failures reproduced at that head.

The [verified M8 app run](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49461367282)
at `b9c1afa` passed 56 database checks and 30 browser tests. Branding,
P1 lifecycle and subscription timed out. The stored real-provider case skipped
in fixture mode. Analytics again stopped during collection on the
OpenTelemetry warning, and the audit reported 13 entries.

### Integration and operational limits

- The frontend branch retains the working US/USD P1 Mid backend. Its market
  limits include quotas, end-of-day observations, compact history of up to 100
  bars per fetch, unadjusted bars and potentially stale cached values.
- The separate PSX/PKR checkout has uncommitted foundational code. Its runtime,
  migrations and dependency remediation were outside this handoff. Do not
  merge, copy or apply its untracked migration as part of frontend work.
- The Pakistan-first target needs rights-cleared PSX daily and intraday coverage,
  KSE-100 conventions, publisher permissions and Pakistan-focused evaluation
  labels before live integration. Supervisor confirmation remains pending where
  applicable. [Market scope](PAKISTAN_MARKET_SCOPE.md) and
  [verified planning sources](DATA_SOURCE_REGISTRY.md) record the open items.
- Public runtime, current production OAuth, email delivery, and restore status
  were not verified. The local recovery outbox and past deployment evidence
  establish limited development evidence.

## E. Next development phases

Begin each phase only when assigned. Read the matching [PRD section](../IFMS_PRD_v1.0.docx)
and [TRD](../IFMS_TRD_v1.0.docx) plus the relevant adapters and browser specs.

| Phase | Approved features and frontend dependency |
| --- | --- |
| University submission review | Review the [submission package](university-ui-submission/README.md), evidence gaps and known CI findings. Wait for a separately assigned task before backend integration or release. |

## F. Non-negotiable rules

- Scope comes from the approved Proposal, PRD and TRD. The checked-in module
  index is a navigation aid. The Proposal PDF is local-only. Keep phase
  boundaries and exclude unsupported features.
- Preserve working M1 through M3 and subscription behavior. Reuse typed frontend
  adapters and M4 through M6 evidence. Keep assessments and fixtures explicitly
  synthetic. Serve new unfinished module previews only in development.
- Frontend phases do not implement unfinished backend services, live ingestion,
  inference, or schema migrations. Preserve exact server-side financial
  calculations, ownership/authorization, OAuth, CSRF, provenance and existing
  validations. Keep private configuration and user-identifying data out of Git,
  test output and screenshots.
- Use the isolated frontend checkout. Follow [AGENTS.md](../AGENTS.md), review
  the scoped diff and run relevant validation. Verify CI against the current
  commit and record known limits. Keep draft PR #4 and handoff current.
- Preserve the other checkout. Never push directly to `main`, force-push a
  shared branch, or bypass a protection. The active
  [main ruleset](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/rules/24410479) requires a pull request, one approving
  review and resolved threads. It blocks deletion and non-fast-forward
  updates. Its named status check list was empty. The legacy protection API
  returned 403 to the integration. Reverify active rules and release status
  before obtaining separate owner approval to merge or deploy.
