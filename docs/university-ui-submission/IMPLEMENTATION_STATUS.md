# Frontend implementation status

The approved design inventory covers 12 modules and 60 features. Fifteen feature IDs fall within the integrated M1–M3 module scope. Forty-five fall within the M4–M12 synthetic development-preview scope. The [coverage matrix](../ui-evidence/ALL_MODULES_COVERAGE.md) gives feature-specific evidence and any gaps. This grouping identifies frontend scope and does not imply complete operational acceptance of all 15 integrated feature requirements.

| Module | Classification | Demonstrated behavior and boundaries |
| --- | --- | --- |
| M1 Authentication | Functional application | Account registration and sign-in, settings, password and session interfaces, role controls. OAuth needs configured credentials. Recovery delivery and production configuration require separate verification. |
| M2 Portfolio | Functional application | USD portfolio, fractional transactions and derived holdings, cached-price valuation and watchlists. No live trading or execution. |
| M3 Market data | Functional application | Asset catalog, quote/history and volume with source and freshness, administrative refresh/validation. The updated captures use synthetic fixture mode. Real-provider evidence is historical and subject to source configuration and quotas. |
| M4 Intelligence | Synthetic frontend preview | Signal, training-run and evaluation examples from deterministic fixtures. Actual model training, inference and evaluation pipelines remain future work. |
| M5 News | Synthetic frontend preview | Canonical article, category, duplicate-group and administration states. Real source acquisition and ingestion are pending. |
| M6 Events | Synthetic frontend preview | Event classification, entities, significance and relationship records reference compatible sample evidence. Automated event processing remains pending. |
| M7 Relevance | Synthetic frontend preview | Sample asset, sector and portfolio mappings and versioned simulated scores. Live account-scoped scoring remains pending. |
| M8 Risk | Synthetic frontend preview | Sample allocation, concentration, volatility, exposure and risk indicators with coverage and uncertainty examples. Actual risk computation over working portfolios remains pending. |
| M9 Forecasting | Synthetic frontend preview | Sample history, model versions, generation and evaluation, including gap and uncertainty states. Actual forecasts remain pending. |
| M10 Scenarios | Synthetic frontend preview | Editable sample assumptions and deterministic hypothetical result comparisons. Real portfolio simulation remains pending. |
| M11 Memory | Synthetic frontend preview | Owner-scoped sample interests, timeline and theme records; local changes reset on leaving or reload. Persistent monitoring and theme detection are pending. |
| M12 Alerts and Assistant | Synthetic frontend preview | Owner-scoped sample alerts, preset priorities, local read/dismiss state and script-based conversation with citations. Delivery, durable history, ranking and LLM inference remain pending. |

## Evidence limits

Current M1–M3 screenshots show the actual rendered application against a disposable local fixture database. Synthetic market labels distinguish the seeded observations from live prices. M4–M12 screenshots show the development preview views; their displayed analytical results and evidence are simulated. Prior real-market and OAuth demonstrations remain dated historical evidence.

The separate PSX/PKR backend workstream is outside this frontend branch. Working M1–M3 markets and portfolios use the existing USD implementation, while later previews use PSX/PKR examples internally. The portfolio records, market data and preview data sources therefore have different scopes.

The new screenshot set provides broad desktop and representative mobile evidence rather than a separate mobile image for every feature. Read the [QA report](QA_REPORT.md) for the verified reflow check counts, current hosted CI outcomes and remaining issues. The draft pull request is a review checkpoint for frontend QA. No merge, deployment or new backend modules were authorized for this phase.
