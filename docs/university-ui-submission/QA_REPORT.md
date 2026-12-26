# Final frontend QA report

**Baseline:** `961609a` on `feature/frontend-foundation` (M12 handoff and foundation test correction).
**Reviewed UI and evidence revision:** `1a4fac492a61aabc7c85a49e22365184ac88582e`.
**Scope:** approved Proposal, PRD §6 and TRD module matrix, all 12 modules and 60 approved feature IDs. The submission records interface coverage and the distinction between integrated functionality and synthetic preview behavior.

## University Feedback Resolution — Increased UI Font Size

The previous evaluation panel requested larger text. The source audit found
navigation, forms, tables, status indicators and module captions using 7–13px
sizes, with additional font reductions at mobile breakpoints. Small chart ticks
were particularly difficult to read during a projected demonstration.

The shared style sheet now defines a relative type scale (`--font-body`,
`--font-caption`, `--font-table`, `--font-card`, `--font-section` and
`--font-page`). The normal root size is 16px. Body line-height is 1.55. Shared
components and existing module-specific styles use the scale. Chart.js uses a
14px default with the established Segoe UI font family. The following are
representative baseline source values and the updated presentation.

| Element | Before | Updated |
| --- | ---: | ---: |
| Body text | 16px inherited, many local 10–13px overrides | 16px explicit |
| Page title | 31px desktop, 27px mobile | 32px desktop, 28px narrow mobile |
| Page description | 10–11px | 16px |
| Panel section heading | 13–14px | 22px |
| Module card title | about 14.4px | 18px |
| Sidebar navigation | 12px | 16px |
| Buttons | 11–12px | 16px |
| Field labels and controls | 10–13px | 16px |
| Financial table values | 10px | 16px |
| Table column heads | 8px | 14px |
| Supporting captions and badges | 7–10px | 14px |
| Chart labels, legends and tooltips | 11–12px | 14px |
| Warnings and validation messages | 12px | 16px |

Shared typography and spacing were applied through `styles.css`, module CSS,
the existing foundation primitives and chart styles. The sidebar was widened
and made vertically scrollable. The closed mobile drawer removes its controls
from keyboard navigation, and the open drawer supports Escape, navigation
selection and focus restoration. Form actions, status groups, card headings
and panels wrap. Tables have their own horizontal scroll containers. The color
palette, brand, existing screen hierarchy and analysis content are recognizable.

Two visual review rounds corrected crowded date labels in the narrow market
chart, the auth story's dark-on-dark supporting labels, the synthetic preview
badge and inactive plan text contrast, and inherited small evidence counts.
Chart axes use fewer labels and additional space; observations remain available
in accessible tables. Scoped screenshot scripts reset scroll position before
capture. Historical images remain intact.

| Comparison | Earlier capture | Updated capture |
| --- | --- | --- |
| Login desktop | [Earlier login](../ui-evidence/iipa-branding-2026-10-28/iipa-login-desktop.png) | [Enlarged fields](../ui-evidence/final-qa/m1-auth/login-desktop.png) |
| Portfolio values | [Earlier portfolio](../ui-evidence/p1-real-2026-10-27/real-portfolio-desktop.png) | [Updated fixture portfolio](../ui-evidence/final-qa/m2-portfolios/portfolio-detail-desktop.png) |
| Market chart | [Earlier chart](../ui-evidence/p1-real-2026-10-27/real-market-AAPL-mobile.png) | [Updated chart and controls](../ui-evidence/final-qa/m3-markets/market-detail-mobile.png) |
| Risk allocation | [Earlier mobile](../ui-evidence/m8-risk/risk-allocation-mobile.png) | [Updated mobile](../ui-evidence/final-qa/m8-risk/risk-allocation-mobile.png) |
| Alerts assistant | [Earlier mobile](../ui-evidence/m12-alerts/alerts-assistant-mobile.png) | [Updated mobile](../ui-evidence/final-qa/m12-alerts/alerts-assistant-mobile.png) |

Earlier real-provider P1 images and current fixture images use different data.
The comparison is for presentation and typography.

### Responsive and actual browser zoom validation

- Desktop screenshots use a 1440 × 1000 viewport; representative mobile
  screenshots use 390 × 844. The functional P1 capture flow and the earlier
  module specifications check screen-specific interactions and page overflow.
  The sidebar, chart and responsive table samples were also inspected visually.
- Real browser zoom was tested in an isolated Chrome for Testing 156 profile via
  `chrome.tabs.setZoom` at 1.25 and 2.0. The test verified the zoom API's
  returned level and `devicePixelRatio` values of 1.25 and 2.0. The CSS viewport
  was 1139 × 724 at 125% and 712 × 452 at 200%. This tests page reflow and text
  rendering through browser zoom.
- Both levels passed all 13 checks (26 total) with no page-level horizontal
  overflow. The checks covered M1 login, M2 portfolios and create dialog, M3
  market detail, M4 sentiment, M5 news, M6 evidence detail, M7 portfolio
  relevance, M8 allocation, M9 history, M10 builder, M11 timeline and M12
  assistant. A synthetic account was registered in the disposable test DB;
  the 200% drawer could reach Sign out and Escape restored toggle focus. The
  create dialog's action could be scrolled into view. The CSS body stayed 16px
  and the page headings 32px at the tested desktop zoom widths.
- Ten viewport images show the login, create dialog, market chart, risk
  chart and assistant at both levels. Browser-surface captures retain the
  full visible viewport. At 200%, use vertical scrolling for below-fold
  content and within the dialog. The chart examples are scrolled into view.

[125% login](../ui-evidence/final-qa/zoom/login-125.png) ·
[200% login](../ui-evidence/final-qa/zoom/login-200.png) ·
[200% dialog actions](../ui-evidence/final-qa/zoom/portfolio-dialog-200.png) ·
[200% market chart](../ui-evidence/final-qa/zoom/market-200.png) ·
[200% allocation](../ui-evidence/final-qa/zoom/risk-200.png) ·
[200% assistant](../ui-evidence/final-qa/zoom/assistant-200.png)

## Feature coverage and UI consistency

The [complete coverage matrix](../ui-evidence/ALL_MODULES_COVERAGE.md) records
each of the 60 features, the route, implementation classification and evidence.
The [screenshot index](../ui-evidence/UNIVERSITY_SCREENSHOT_INDEX.md) identifies all 101 new PNGs (91 module captures and ten true-zoom captures). M1–M3 use integrated application screens with seeded synthetic
market data for safe capture. M4–M12 use protected development-only previews.
Their analytical results, monitoring and alerts are simulated. The M12
assistant is scripted, with exact cited fixture records. It does not run live
AI inference.

Independent source review passed after the correction round. The shared
layout, typography and chart changes preserve the existing routes, business
logic, role checks, account ownership, cookies, CSRF and data contracts. All
preview entry links remain gated by Vite development mode, and the production
bundle scan confirmed exclusion of their code and fixture markers.

Mobile financial tables retain intentional, local horizontal scrolling to
preserve column headings and full data. Long conversation histories and
tall modal forms may scroll internally. No automated full WCAG conformance
audit or every-browser compatibility assertion was made.

## Cross-module navigation and access

The focused specs verify exact source links, guards, owner scopes, filters,
missing records and synthetic-data disclosures. An independent local
browser pass also opened all nine M4–M12 previews through Modules, checked
the exact M6 → M7 event and M12 → M11 monitor links, checked an invalid M12
detail and recorded zero unexpected feature API requests.

| Journey | Verified navigation and limits |
| --- | --- |
| News, Intelligence, Events | Catalog navigation; M4 and M6 link to exact canonical M5 evidence and M6 links to compatible M4 signals. No automatic forward handoff from news to events. |
| Events, Impact Relevance, Portfolio | M6 → M7 event selection and sample portfolio views; M7 uses the M2 holding shape. Live portfolio selection is separate. |
| Portfolio and Risk | Risk links to M2 and exact M7 evidence. Use Modules from working M2 to enter risk preview. |
| Asset history and Forecasting | M9 links to earlier sample market history. Navigate via Modules from the working M3 market screen. |
| Portfolio/Risk and Scenario Analysis | M10 links to M2, sample M8 baseline and compatible M7 evidence. Use Modules to enter scenarios. |
| Events and Event Memory | M11 timeline preserves exact M6 and M7 evidence; navigate via Modules from M6. |
| Monitoring/Relevance and Alerts | M12 detail links to exact M11 and M7 records; navigate to M12 via Modules. |
| Alerts and Assistant | M12 tabs and alert detail, conversation, cited evidence and local history verified. |

## Test and review results

| Check | Local outcome |
| --- | --- |
| `npm.cmd run lint` | Passed |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd test` | 76 web and 33 API tests passed |
| `npm.cmd run build` | Passed; production bundle scan passed |
| `npm.cmd run test:db` | 56 disposable PostgreSQL 16 tests passed |
| Full local browser suite using isolated override | 62 passed, one real-provider case skipped in fixture mode, no failures. All three previously timing-out branding, lifecycle and subscription tests passed. |
| Final focused capture rerun after small presentation fixes | 58 passed, zero failures and zero skips on the final presentation revision. 91 module PNGs refreshed; 10 actual zoom PNGs already captured on the same source. |
| Actual browser zoom and navigation | 26 zoom checks passed, 11 catalog/evidence checks plus an invalid-record check passed |
| Independent source/security review | PASS after fixes to mobile navigation, supporting captions, colors and chart spacing |
| `npm.cmd audit --audit-level=moderate --json` | Failed with seven advisories (one moderate, four high, two critical) on the unchanged dependency tree; the earlier M12 audit reported 15. Advisory counts differ across these dated runs. |
| Live external providers, OAuth, staging, production | Not exercised in this frontend QA; existing integration evidence remains dated. |

Full browser and integration tests use distinct disposable loopback DBs. Chrome
fixture browser checks ran with the ignored alternate-port Playwright override
to preserve the running local demo. New `IIPA_SCREENSHOT_ROOT` overrides
prevent the evidence capture jobs from overwriting historical captures. Testing
uses the existing dependency tree, Node 24.22.1, and a project-local isolated
Chrome for Testing download for actual zoom. No application dependencies,
database migrations, credentials, live services or deployment configuration
were changed.

### Reproducible local test commands

Run the configured workspace scripts with Node 24 and separate disposable
PostgreSQL databases. The final browser evidence run used the existing ignored
alternate-port override. When the standard ports are available, omit that
override.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:db
$env:E2E_BROWSER_CHANNEL = 'chrome'
$env:E2E_REAL_MARKET = '0'
npm.cmd run test:e2e -- --config .tmp/m9.playwright.config.ts --global-timeout=300000
$env:IIPA_SCREENSHOT_ROOT = 'docs/ui-evidence/final-qa'
$env:IIPA_NEWS_SCREENSHOTS = '1'
foreach ($module in 4..12) {
  [Environment]::SetEnvironmentVariable("IIPA_M${module}_SCREENSHOTS", '1', 'Process')
}
npm.cmd run test:e2e -- --config .tmp/m9.playwright.config.ts tests/e2e/final-qa.spec.ts tests/e2e/intelligence.spec.ts tests/e2e/news.spec.ts tests/e2e/events.spec.ts tests/e2e/relevance.spec.ts tests/e2e/risk.spec.ts tests/e2e/forecasts.spec.ts tests/e2e/scenarios.spec.ts tests/e2e/memory.spec.ts tests/e2e/alerts.spec.ts --global-timeout=300000
npm.cmd audit --audit-level=moderate --json --fetch-retries=0 --fetch-timeout=20000
```

The capture flags and screenshot root above deliberately write into the final
QA evidence folders. Earlier evidence remains in the historical module
directories. Zoom was verified separately with an isolated Chrome for Testing
browser profile, a temporary extension using the browser's tab zoom API, and
full viewport PNG capture via Chrome DevTools Protocol.
### Hosted CI baseline

[Latest pre-QA PR run](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49988593930)
on `961609a` passed 58 browser tests (including the corrected M12 foundation
regression), failed three legacy branding, P1 lifecycle and subscription
timeouts, and skipped one fixture-mode real provider test. Its analytics
collection failed with the inherited OpenTelemetry deprecation warning and
quality audit reported vulnerabilities. The sibling Windows quality job was
cancelled. [Policy check](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/49988594028)
passed. The latest proposed revision runs are tracked in [draft PR #4](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4/checks).

## Remaining limits and university readiness

The interface package is suitable for a university design demonstration of
the implemented features and clearly labeled previews, subject to the
coverage matrix's explicit gaps. It does not certify the later backend,
licensed PSX feed, model training/inference, live monitoring or alert delivery.
The working portfolio and market API remains US/USD on this branch; sample
previews illustrate the Pakistan-first target. The previous provider and
Google OAuth demonstrations are dated evidence. Analytics dependencies and
the inherited npm vulnerability findings require separately scoped remediation.

No merge, deployment or backend implementation was performed. The
[screenshot catalog](SCREENSHOT_CATALOG.md) and [implementation status](IMPLEMENTATION_STATUS.md)
provide the submission navigation and limits.
