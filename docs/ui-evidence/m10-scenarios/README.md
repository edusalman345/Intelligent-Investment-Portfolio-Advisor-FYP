# M10 Scenario Lab UI evidence

The captures use authenticated sample portfolios, PSX holdings and PKR valuations.
The hypothetical outcomes come from preset fixtures. Desktop captures use a
1440 × 1000 viewport and the mobile capture uses 390 × 844.

| Scope | Visual evidence |
| --- | --- |
| Overview | [Sample portfolio and saved scenarios](scenario-overview-desktop.png) · [Stale and partially priced baseline](scenario-partial-baseline-desktop.png) |
| SCEN-01 · What-if analysis | [Builder and reviewed market assumption](scenario-builder-desktop.png) |
| SCEN-02 · Portfolio stress scenarios | [Energy shock and affected holdings](scenario-stress-desktop.png) |
| SCEN-03 · Asset change scenarios | [PSO target price in PKR](scenario-asset-change-desktop.png) |
| SCEN-04 · Exposure comparison | [Sector chart and baseline versus hypothetical values](scenario-exposure-desktop.png) · [Mobile asset comparison](scenario-exposure-mobile.png) |
| SCEN-05 · Scenario results | [Saved result and history](scenario-results-desktop.png) · [Failed result](scenario-failed-desktop.png) · [Mobile result](scenario-results-mobile.png) |

Set `IIPA_M10_SCREENSHOTS=1` to regenerate the captures with the
[Scenario Lab Playwright specification](../../../tests/e2e/scenarios.spec.ts).
