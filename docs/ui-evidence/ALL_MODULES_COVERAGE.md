# IIPA feature-to-screenshot coverage matrix

The approved Proposal, PRD §6 and TRD define twelve modules and 60 feature IDs. This matrix follows the [checked-in module inventory](../../apps/web/src/foundation/modules.ts). **15** features map to functioning M1–M3 application interfaces and **45** map to development-only, synthetic M4–M12 interfaces. These are frontend coverage classifications, with operational and evidence limitations recorded at row level.

Screenshots link to the refreshed `final-qa` set. **D** = desktop capture, **M** = feature-specific mobile capture. A desktop-only feature may have a mobile module walkthrough without its own mobile image. **P** = associated browser flow passed in the full 62-pass local suite (one real-provider case skipped) and final 58-pass focused recapture. See the [QA report](../university-ui-submission/QA_REPORT.md) for exact commands, revision and limits. Screenshots record rendered presentation and fixture behavior.

## M1 · User Authentication

Classification for every row below: **Functional application**. Browser evidence: [final-qa.spec.ts](../../tests/e2e/final-qa.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| AUTH-01 · User registration and login | /register · /login | [register-desktop.png](final-qa/m1-auth/register-desktop.png) · [login-desktop.png](final-qa/m1-auth/login-desktop.png) · [login-mobile.png](final-qa/m1-auth/login-mobile.png) | D + M | P — Email registration, sign-in and protected route guards; external Google flow has historical evidence only. |
| AUTH-02 · Password management | /forgot-password · /settings | [password-recovery-desktop.png](final-qa/m1-auth/password-recovery-desktop.png) · [settings-desktop.png](final-qa/m1-auth/settings-desktop.png) · [settings-mobile.png](final-qa/m1-auth/settings-mobile.png) | D + M | P — Recovery form and account password controls; delivery/reset completion tested previously, not a live email-provider capture. |
| AUTH-03 · Role-based access | /settings · /markets | [settings-desktop.png](final-qa/m1-auth/settings-desktop.png) · [admin-refresh-desktop.png](final-qa/m1-auth/../m3-markets/admin-refresh-desktop.png) | D | P — Investor identity and admin-only market operation; role gate exercised in final-qa spec, no role-administration UI. |
| AUTH-04 · User profile management | /settings | [settings-desktop.png](final-qa/m1-auth/settings-desktop.png) · [settings-mobile.png](final-qa/m1-auth/settings-mobile.png) | D + M | P — Profile section and account identity; integrated profile controls, disposable account only. |
| AUTH-05 · Session management | /settings | [settings-desktop.png](final-qa/m1-auth/settings-desktop.png) · [settings-mobile.png](final-qa/m1-auth/settings-mobile.png) · [session-revoke-desktop.png](final-qa/m1-auth/session-revoke-desktop.png) | D + M | P — Active sessions and revoke confirmation; session revocation behavior also covered by auth tests. |

## M2 · Portfolio Management

Classification for every row below: **Functional application**. Browser evidence: [final-qa.spec.ts](../../tests/e2e/final-qa.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| PORT-01 · Portfolio creation | /portfolios | [portfolio-create-desktop.png](final-qa/m2-portfolios/portfolio-create-desktop.png) | D | P — Creates USD fixture-test portfolio; PKR preview separate. |
| PORT-02 · Holdings management | /portfolios/:id | [portfolio-detail-desktop.png](final-qa/m2-portfolios/portfolio-detail-desktop.png) · [portfolio-detail-mobile.png](final-qa/m2-portfolios/portfolio-detail-mobile.png) | D + M | P — Ledger-derived holdings and quantities; no manual independent holdings edit. |
| PORT-03 · Transaction management | /portfolios/:id | [transaction-desktop.png](final-qa/m2-portfolios/transaction-desktop.png) · [portfolio-detail-desktop.png](final-qa/m2-portfolios/portfolio-detail-desktop.png) | D | P — Record a transaction and inspect ledger; reversal controls in existing lifecycle tests. |
| PORT-04 · Portfolio valuation | /portfolios/:id | [portfolio-detail-desktop.png](final-qa/m2-portfolios/portfolio-detail-desktop.png) · [portfolio-detail-mobile.png](final-qa/m2-portfolios/portfolio-detail-mobile.png) | D + M | P — Integrated valuation with explicitly synthetic market observations. |
| PORT-05 · Watchlist management | /watchlists | [watchlist-desktop.png](final-qa/m2-portfolios/watchlist-desktop.png) | D | P — Create watchlist and add asset; no dedicated mobile current capture. |

## M3 · Market Data Management

Classification for every row below: **Functional application**. Browser evidence: [final-qa.spec.ts](../../tests/e2e/final-qa.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| MDAT-01 · Market data collection | /markets · /markets/:id | [admin-refresh-desktop.png](final-qa/m3-markets/admin-refresh-desktop.png) | D | P — Administrator refresh UI and fixture collection; live licensed PSX collection not exercised. |
| MDAT-02 · Current price updates | /markets/:id | [market-detail-desktop.png](final-qa/m3-markets/market-detail-desktop.png) · [market-detail-mobile.png](final-qa/m3-markets/market-detail-mobile.png) · [admin-refresh-desktop.png](final-qa/m3-markets/admin-refresh-desktop.png) | D + M | P — Fixture price/source and refresh; real provider fixture-mode case skipped. |
| MDAT-03 · Historical market data | /markets/:id | [market-detail-desktop.png](final-qa/m3-markets/market-detail-desktop.png) · [market-detail-mobile.png](final-qa/m3-markets/market-detail-mobile.png) | D + M | P — Historical chart, date observations and source. |
| MDAT-04 · Trading volume | /markets/:id | [market-detail-desktop.png](final-qa/m3-markets/market-detail-desktop.png) · [market-detail-mobile.png](final-qa/m3-markets/market-detail-mobile.png) | D + M | P — Latest volume and dated observation details. |
| MDAT-05 · Data validation | /markets/:id | [admin-refresh-desktop.png](final-qa/m3-markets/admin-refresh-desktop.png) · [market-detail-desktop.png](final-qa/m3-markets/market-detail-desktop.png) | D | P — Source and administrator refresh outcomes; API/provider validation tests, no invalid-provider live screenshot. |

## M4 · ML Intelligence Engine

Classification for every row below: **Synthetic frontend preview**. Browser evidence: [intelligence.spec.ts](../../tests/e2e/intelligence.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| ML-01 · Sentiment analysis | /intelligence/sentiment | [intelligence-sentiment-desktop.png](final-qa/m4-intelligence/intelligence-sentiment-desktop.png) · [intelligence-sentiment-mobile.png](final-qa/m4-intelligence/intelligence-sentiment-mobile.png) | D + M | P — Filter sentiment and open canonical news evidence. |
| ML-02 · Market/news anomaly detection | /intelligence/anomalies | [intelligence-anomalies-desktop.png](final-qa/m4-intelligence/intelligence-anomalies-desktop.png) | D | P — Inspect market and news signals; algorithm not live. |
| ML-03 · Activity trend detection | /intelligence/trends | [intelligence-trends-desktop.png](final-qa/m4-intelligence/intelligence-trends-desktop.png) | D | P — Sample PSX activity trend display; no analytical pipeline. |
| ML-04 · Model training | /intelligence/runs | [intelligence-training-desktop.png](final-qa/m4-intelligence/intelligence-training-desktop.png) | D | P — Admin-only simulated training run records. |
| ML-05 · Model evaluation | /intelligence/evaluation | [intelligence-evaluation-desktop.png](final-qa/m4-intelligence/intelligence-evaluation-desktop.png) | D | P — Inspect compatible simulated evaluation metrics; actual training/evaluation pending. |

## M5 · Financial News Processing

Classification for every row below: **Synthetic frontend preview**. Browser evidence: [news.spec.ts](../../tests/e2e/news.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| NEWS-01 · News source integration | /news/operations | [news-operations-desktop.png](final-qa/m5-news/news-operations-desktop.png) | D | P — Operator source registry display; external adapters pending. |
| NEWS-02 · News collection | /news/operations | [news-operations-desktop.png](final-qa/m5-news/news-operations-desktop.png) | D | P — Local simulated collection run with evidence. |
| NEWS-03 · News categorization | /news | [news-feed-desktop.png](final-qa/m5-news/news-feed-desktop.png) · [news-feed-mobile.png](final-qa/m5-news/news-feed-mobile.png) | D + M | P — Filter sample feed by category. |
| NEWS-04 · Duplicate removal | /news/:articleId | [news-article-desktop.png](final-qa/m5-news/news-article-desktop.png) · [news-feed-desktop.png](final-qa/m5-news/news-feed-desktop.png) | D | P — Canonical article and grouped source reports; dedup service pending. |
| NEWS-05 · News metadata management | /news/:articleId | [news-article-desktop.png](final-qa/m5-news/news-article-desktop.png) | D | P — Source metadata, timestamp and reference presentation. |

## M6 · Event Detection Engine

Classification for every row below: **Synthetic frontend preview**. Browser evidence: [events.spec.ts](../../tests/e2e/events.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| EVENT-01 · Event identification | /events · /events/feed | [events-overview-desktop.png](final-qa/m6-events/events-overview-desktop.png) · [events-feed-desktop.png](final-qa/m6-events/events-feed-desktop.png) | D | P — Sample events and feed filters. |
| EVENT-02 · Event classification | /events/:eventId | [event-detail-desktop.png](final-qa/m6-events/event-detail-desktop.png) · [event-detail-mobile.png](final-qa/m6-events/event-detail-mobile.png) | D + M | P — Event category and canonical news/intelligence links. |
| EVENT-03 · Entity identification | /events/technology-dispatch | [event-entities-desktop.png](final-qa/m6-events/event-entities-desktop.png) | D | P — Resolved and unresolved sample entity references. |
| EVENT-04 · Event significance | /events/:eventId | [event-significance-desktop.png](final-qa/m6-events/event-significance-desktop.png) | D | P — Fixture significance and evidence uncertainty. |
| EVENT-05 · Related event detection | /events/:eventId | [event-timeline-desktop.png](final-qa/m6-events/event-timeline-desktop.png) | D | P — Related events timeline and reciprocal navigation. |

## M7 · Impact Relevance Engine

Classification for every row below: **Synthetic frontend preview**. Browser evidence: [relevance.spec.ts](../../tests/e2e/relevance.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| REL-01 · Asset-event mapping | /relevance/assets | [asset-mapping-desktop.png](final-qa/m7-relevance/asset-mapping-desktop.png) · [asset-mapping-uncertainty-desktop.png](final-qa/m7-relevance/asset-mapping-uncertainty-desktop.png) | D | P — Mapping, uncertainty and exact M6/M5 links. |
| REL-02 · Portfolio relevance analysis | /relevance/portfolio | [portfolio-relevance-desktop.png](final-qa/m7-relevance/portfolio-relevance-desktop.png) · [portfolio-relevance-stale-desktop.png](final-qa/m7-relevance/portfolio-relevance-stale-desktop.png) | D | P — Sample owner-scoped portfolios, stale and uncovered holdings. |
| REL-03 · Sector impact analysis | /relevance/sectors | [sector-impact-desktop.png](final-qa/m7-relevance/sector-impact-desktop.png) | D | P — Constituent evidence and supported direction. |
| REL-04 · Historical comparison | /relevance/history | [historical-comparison-desktop.png](final-qa/m7-relevance/historical-comparison-desktop.png) · [historical-observation-desktop.png](final-qa/m7-relevance/historical-observation-desktop.png) | D | P — Comparison control and missing-history states. |
| REL-05 · Relevance scoring | /relevance/scores | [relevance-scoring-desktop.png](final-qa/m7-relevance/relevance-scoring-desktop.png) · [relevance-scoring-mobile.png](final-qa/m7-relevance/relevance-scoring-mobile.png) | D + M | P — Score factors, missing inputs and source link. |

## M8 · Portfolio Risk Analysis

Classification for every row below: **Synthetic frontend preview**. Browser evidence: [risk.spec.ts](../../tests/e2e/risk.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| RISK-01 · Portfolio allocation analysis | /risk/allocation | [risk-allocation-chart-desktop.png](final-qa/m8-risk/risk-allocation-chart-desktop.png) · [risk-allocation-table-desktop.png](final-qa/m8-risk/risk-allocation-table-desktop.png) · [risk-allocation-mobile.png](final-qa/m8-risk/risk-allocation-mobile.png) · [risk-allocation-unpriced-desktop.png](final-qa/m8-risk/risk-allocation-unpriced-desktop.png) | D + M | P — Chart/table, exact holding references and unpriced assets. |
| RISK-02 · Concentration analysis | /risk/concentration | [risk-concentration-desktop.png](final-qa/m8-risk/risk-concentration-desktop.png) | D | P — Ranked holdings and incomplete coverage limit. |
| RISK-03 · Volatility analysis | /risk/volatility | [risk-volatility-desktop.png](final-qa/m8-risk/risk-volatility-desktop.png) · [risk-volatility-insufficient-desktop.png](final-qa/m8-risk/risk-volatility-insufficient-desktop.png) | D | P — Window control and insufficient return states. |
| RISK-04 · Exposure analysis | /risk/exposure | [risk-exposure-desktop.png](final-qa/m8-risk/risk-exposure-desktop.png) | D | P — Scoped exposure comparisons and exact M7 link. |
| RISK-05 · Risk indicators | /risk/indicators | [risk-indicators-desktop.png](final-qa/m8-risk/risk-indicators-desktop.png) · [risk-indicators-warning-mobile.png](final-qa/m8-risk/risk-indicators-warning-mobile.png) | D + M | P — Timestamp and snapshot/simulated indicator limits. |

## M9 · Forecasting Engine

Classification for every row below: **Synthetic frontend preview**. Browser evidence: [forecasts.spec.ts](../../tests/e2e/forecasts.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| FCST-01 · Historical trend analysis | /forecasts/history | [forecast-history-desktop.png](final-qa/m9-forecasting/forecast-history-desktop.png) · [forecast-history-gap-desktop.png](final-qa/m9-forecasting/forecast-history-gap-desktop.png) | D | P — Historical sessions, missing history and market source link. |
| FCST-02 · Model training | /forecasts/training | [forecast-training-desktop.png](final-qa/m9-forecasting/forecast-training-desktop.png) | D | P — Admin-only simulated runs. |
| FCST-03 · Forecast generation | /forecasts/generate | [forecast-generation-desktop.png](final-qa/m9-forecasting/forecast-generation-desktop.png) · [forecast-insufficient-desktop.png](final-qa/m9-forecasting/forecast-insufficient-desktop.png) | D | P — Simulated completed/failed and insufficient forecasts. |
| FCST-04 · Forecast evaluation | /forecasts/evaluation | [forecast-evaluation-desktop.png](final-qa/m9-forecasting/forecast-evaluation-desktop.png) · [forecast-evaluation-awaiting-desktop.png](final-qa/m9-forecasting/forecast-evaluation-awaiting-desktop.png) | D | P — Compatible holdouts and unrealized target labels. |
| FCST-05 · Uncertainty reporting | /forecasts/uncertainty | [forecast-uncertainty-desktop.png](final-qa/m9-forecasting/forecast-uncertainty-desktop.png) · [forecast-uncertainty-mobile.png](final-qa/m9-forecasting/forecast-uncertainty-mobile.png) · [forecast-calibration-missing-desktop.png](final-qa/m9-forecasting/forecast-calibration-missing-desktop.png) | D + M | P — Bounds, confidence and missing calibration. |

## M10 · Scenario Analysis

Classification for every row below: **Synthetic frontend preview**. Browser evidence: [scenarios.spec.ts](../../tests/e2e/scenarios.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| SCEN-01 · What-if analysis | /scenarios/builder | [scenario-builder-desktop.png](final-qa/m10-scenarios/scenario-builder-desktop.png) | D | P — Edit, validate and preview scenario assumptions. |
| SCEN-02 · Portfolio stress scenarios | /scenarios/stress | [scenario-stress-desktop.png](final-qa/m10-scenarios/scenario-stress-desktop.png) | D | P — Simulated stress outcomes and M7 evidence. |
| SCEN-03 · Asset change scenarios | /scenarios/asset | [scenario-asset-change-desktop.png](final-qa/m10-scenarios/scenario-asset-change-desktop.png) · [scenario-partial-baseline-desktop.png](final-qa/m10-scenarios/scenario-partial-baseline-desktop.png) | D | P — PKR target-price case and unavailable pricing. |
| SCEN-04 · Exposure comparison | /scenarios/exposure | [scenario-exposure-desktop.png](final-qa/m10-scenarios/scenario-exposure-desktop.png) · [scenario-exposure-mobile.png](final-qa/m10-scenarios/scenario-exposure-mobile.png) | D + M | P — Compare sample baseline with scenario results. |
| SCEN-05 · Scenario results | /scenarios/results | [scenario-results-desktop.png](final-qa/m10-scenarios/scenario-results-desktop.png) · [scenario-results-mobile.png](final-qa/m10-scenarios/scenario-results-mobile.png) · [scenario-failed-desktop.png](final-qa/m10-scenarios/scenario-failed-desktop.png) | D + M | P — Reopen saved/failed examples and review output status. |

## M11 · Event Memory Monitoring

Classification for every row below: **Synthetic frontend preview**. Browser evidence: [memory.spec.ts](../../tests/e2e/memory.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| MEM-01 · Future event saving | /monitoring | [memory-saved-desktop.png](final-qa/m11-memory/memory-saved-desktop.png) | D | P — Save/remove events locally in current preview. |
| MEM-02 · Company monitoring | /monitoring/companies | [memory-companies-desktop.png](final-qa/m11-memory/memory-companies-desktop.png) | D | P — Follow/unfollow sample issuers and inspect evidence. |
| MEM-03 · Topic monitoring | /monitoring/topics | [memory-topics-desktop.png](final-qa/m11-memory/memory-topics-desktop.png) | D | P — Enter keyword and view local matches. |
| MEM-04 · Event timeline | /monitoring/timeline | [memory-timeline-desktop.png](final-qa/m11-memory/memory-timeline-desktop.png) · [memory-timeline-mobile.png](final-qa/m11-memory/memory-timeline-mobile.png) | D + M | P — Filter timeline and open exact M6 event. |
| MEM-05 · Emerging theme detection | /monitoring/themes | [memory-themes-desktop.png](final-qa/m11-memory/memory-themes-desktop.png) · [memory-themes-mobile.png](final-qa/m11-memory/memory-themes-mobile.png) | D + M | P — Attributable emerging themes; real monitoring pending. |

## M12 · Intelligent Alerts Assistant

Classification for every row below: **Synthetic frontend preview**. Browser evidence: [alerts.spec.ts](../../tests/e2e/alerts.spec.ts).

| ID and approved feature | Route or screen | Screenshot evidence | View | Validation and limitation |
| --- | --- | --- | --- | --- |
| ALERT-01 · Personalized alerts | /alerts | [alerts-inbox-desktop.png](final-qa/m12-alerts/alerts-inbox-desktop.png) · [alerts-inbox-mobile.png](final-qa/m12-alerts/alerts-inbox-mobile.png) | D + M | P — Personalized sample inbox and filters; no live delivery. |
| ALERT-02 · Alert prioritization | /alerts/priorities | [alerts-priorities-desktop.png](final-qa/m12-alerts/alerts-priorities-desktop.png) | D | P — Preset ties, factors and unavailable priority labels. |
| ALERT-03 · Evidence-based explanations | /alerts/detail/:alertId | [alerts-detail-desktop.png](final-qa/m12-alerts/alerts-detail-desktop.png) · [alerts-conflict-desktop.png](final-qa/m12-alerts/alerts-conflict-desktop.png) · [alerts-insufficient-desktop.png](final-qa/m12-alerts/alerts-insufficient-desktop.png) | D | P — Canonical M5/M6/M7/M11 references, conflict and missing inputs. |
| ALERT-04 · Natural-language assistant | /alerts/assistant | [alerts-assistant-desktop.png](final-qa/m12-alerts/alerts-assistant-desktop.png) · [alerts-assistant-mobile.png](final-qa/m12-alerts/alerts-assistant-mobile.png) | D + M | P — Scripted sample questions, citations and unsupported cases. |
| ALERT-05 · Alert history | /alerts/history | [alerts-history-desktop.png](final-qa/m12-alerts/alerts-history-desktop.png) | D | P — Read/dismiss and reset local state for new viewer. |

## Coverage totals

- M1–M3: 15 integrated-interface features.
- M4–M12: 45 synthetic frontend-preview features.
- 60 feature IDs total; each row has identifiable UI evidence and a stated scope.
- All modules have representative desktop and mobile or actual browser-zoom validation. Individual feature/mobile screenshot gaps are shown in the View column.

See [university screenshot index](UNIVERSITY_SCREENSHOT_INDEX.md), [submission overview](../university-ui-submission/README.md), and [QA report](../university-ui-submission/QA_REPORT.md).
