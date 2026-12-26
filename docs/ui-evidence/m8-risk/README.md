# M8 Portfolio Risk UI evidence

These captures use an authenticated synthetic PSX workspace. The profiles, PKR
valuation snapshots, returns and analytical results are demonstration data.
The full-page desktop captures use a 1440 × 1000 viewport. Mobile captures
use 390 × 844.

| Scope | What to inspect | Screenshots |
| --- | --- | --- |
| Overview | Portfolio selection, valuation timestamp, coverage, allocation, concentration and volatility summary. | [Risk overview](risk-overview-desktop.png) |
| RISK-01 · Portfolio allocation | The chart and accessible holdings table share the priced-value denominator. The OGDC detail links to the earlier M3-style example. Sample Growth keeps SYS visible as unpriced and scopes the 100% share to the priced portion. | [Allocation chart](risk-allocation-chart-desktop.png) · [Holdings table and quote provenance](risk-allocation-table-desktop.png) · [Unpriced holding](risk-allocation-unpriced-desktop.png) · [Mobile allocation](risk-allocation-mobile.png) |
| RISK-02 · Concentration | Holdings ranked by priced share, largest holding and sector figures, definitions and the valuation time. | [Concentration](risk-concentration-desktop.png) |
| RISK-03 · Volatility | Window selection, preset daily series, return coverage, accessible observations and the insufficient-history state. | [Simulated volatility](risk-volatility-desktop.png) · [Insufficient returns](risk-volatility-insufficient-desktop.png) |
| RISK-04 · Exposure | Primary holding filters, a sector comparison with coverage and timestamps, and exact M7 event and asset evidence. | [Exposure comparison](risk-exposure-desktop.png) |
| RISK-05 · Risk indicators | Snapshot and simulated metrics with definitions, dependencies, assessment timestamps, uncertainty and a stale, partially priced mobile example. | [Risk indicators](risk-indicators-desktop.png) · [Mobile warning states](risk-indicators-warning-mobile.png) |

The [M8 Playwright specification](../../../tests/e2e/risk.spec.ts) covers
account scoping, desktop and mobile interactions, source navigation, and API
request boundaries. Set `IIPA_M8_SCREENSHOTS=1` when running the spec to
regenerate these captures.
