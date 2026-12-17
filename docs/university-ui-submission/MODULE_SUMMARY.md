# Approved module summary

The Proposal, PRD §6 and TRD define 12 approved modules with five features each. The [checked-in feature inventory](../../apps/web/src/foundation/modules.ts) supplies the feature names and stable identifiers below. The [feature-level coverage matrix](../ui-evidence/ALL_MODULES_COVERAGE.md) records routes, screenshots and validation.

| Module | Approved features | Frontend scope |
| --- | --- | --- |
| M1 · User Authentication | AUTH-01 User registration and login<br>AUTH-02 Password management<br>AUTH-03 Role-based access<br>AUTH-04 User profile management<br>AUTH-05 Session management | Integrated account and security screens |
| M2 · Portfolio Management | PORT-01 Portfolio creation<br>PORT-02 Holdings management<br>PORT-03 Transaction management<br>PORT-04 Portfolio valuation<br>PORT-05 Watchlist management | Integrated USD portfolios, records and watchlists |
| M3 · Market Data Management | MDAT-01 Market data collection<br>MDAT-02 Current price updates<br>MDAT-03 Historical market data<br>MDAT-04 Trading volume<br>MDAT-05 Data validation | Integrated USD market data, fixture-mode evidence for this submission |
| M4 · ML Intelligence Engine | ML-01 Sentiment analysis<br>ML-02 Market/news anomaly detection<br>ML-03 Activity trend detection<br>ML-04 Model training<br>ML-05 Model evaluation | Development preview of model and signal interfaces |
| M5 · Financial News Processing | NEWS-01 News source integration<br>NEWS-02 News collection<br>NEWS-03 News categorization<br>NEWS-04 Duplicate removal<br>NEWS-05 News metadata management | Development preview of news feed, operations and article evidence |
| M6 · Event Detection Engine | EVENT-01 Event identification<br>EVENT-02 Event classification<br>EVENT-03 Entity identification<br>EVENT-04 Event significance<br>EVENT-05 Related event detection | Development preview of events and supporting source records |
| M7 · Impact Relevance Engine | REL-01 Asset-event mapping<br>REL-02 Portfolio relevance analysis<br>REL-03 Sector impact analysis<br>REL-04 Historical comparison<br>REL-05 Relevance scoring | Development preview of attributable relevance assessments |
| M8 · Portfolio Risk Analysis | RISK-01 Portfolio allocation analysis<br>RISK-02 Concentration analysis<br>RISK-03 Volatility analysis<br>RISK-04 Exposure analysis<br>RISK-05 Risk indicators | Development preview of portfolio-risk measurements |
| M9 · Forecasting Engine | FCST-01 Historical trend analysis<br>FCST-02 Model training<br>FCST-03 Forecast generation<br>FCST-04 Forecast evaluation<br>FCST-05 Uncertainty reporting | Development preview of forecasts and evaluation evidence |
| M10 · Scenario Analysis | SCEN-01 What-if analysis<br>SCEN-02 Portfolio stress scenarios<br>SCEN-03 Asset change scenarios<br>SCEN-04 Exposure comparison<br>SCEN-05 Scenario results | Development preview of scenario assumptions and simulated results |
| M11 · Event Memory Monitoring | MEM-01 Future event saving<br>MEM-02 Company monitoring<br>MEM-03 Topic monitoring<br>MEM-04 Event timeline<br>MEM-05 Emerging theme detection | Development preview of monitoring records and timeline groups |
| M12 · Intelligent Alerts Assistant | ALERT-01 Personalized alerts<br>ALERT-02 Alert prioritization<br>ALERT-03 Evidence-based explanations<br>ALERT-04 Natural-language assistant<br>ALERT-05 Alert history | Development preview of alerts, scripted responses and local history |

## Milestones

| Milestone | Modules | Feature IDs |
| --- | --- | ---: |
| P1 Mid | M1–M3 | 15 |
| P1 Final | M4–M6 | 15 |
| P2 Mid | M7–M9 | 15 |
| P2 Final | M10–M12 | 15 |
| **Total** | **12** | **60** |

Subscription Plans is a separately approved informational enhancement. It is outside the 60 feature IDs. The [implementation status](IMPLEMENTATION_STATUS.md) explains the operational boundary of each group.
