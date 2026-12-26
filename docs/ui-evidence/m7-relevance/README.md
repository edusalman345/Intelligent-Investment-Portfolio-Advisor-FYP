# M7 Impact Relevance UI evidence

Captured on 2026-12-15 from the authenticated development preview with a fictional
session. The PSX events, PKR portfolio snapshots and analytical outputs are
synthetic. Desktop captures use a 1440 × 1000 viewport. The mobile capture uses
390 × 844. The PNGs show the full page.

| Scope | What to inspect | Screenshots |
| --- | --- | --- |
| Overview | The selected M6 event, counts of asset and sector relationships, sample portfolios and event-level rows with synthetic portfolio scores. | [Overview](relevance-overview-desktop.png) |
| REL-01 · Asset-event mapping | PSO and OGDC show direct and indirect links with source references, direction where supported and synthetic link scores. The technology example shows an uncertain SYS candidate and an unresolved organization. | [Direct and indirect links](asset-mapping-desktop.png) · [Uncertain and unresolved links](asset-mapping-uncertainty-desktop.png) |
| REL-02 · Portfolio relevance analysis | Sample portfolio selection, matched PSX holdings, PKR valuation and position weights, coverage and M6 general significance. The stale sample shows an unavailable position weight. | [Matched exposure](portfolio-relevance-desktop.png) · [Stale snapshot and missing weight](portfolio-relevance-stale-desktop.png) |
| REL-03 · Sector impact analysis | Energy constituents, sector and asset filters, possible upward fuel procurement costs, confidence and supporting evidence. | [Sector impact](sector-impact-desktop.png) |
| REL-04 · Historical comparison | Two exact M6 records, the comparison control, synthetic similarity, an earlier volume observation, evidence links and limits. | [Historical comparison](historical-comparison-desktop.png) · [Observed volume example](historical-observation-desktop.png) |
| REL-05 · Relevance scoring | Sample score and confidence, scoring version, timestamp, expandable factors, M4 evidence and unavailable inputs. | [Score factors](relevance-scoring-desktop.png) · [Mobile scoring](relevance-scoring-mobile.png) |

The [focused Playwright specification](../../../tests/e2e/relevance.spec.ts)
checks each screen, desktop and mobile layout, filters, cross-module navigation and
access restrictions. It also fails on any API request other than the session read.
Set `IIPA_M7_SCREENSHOTS=1` when running this specification to regenerate the
captures.
