# Owner checklist | M1–M6

[Guide](P1_OWNER_TESTING_GUIDE.md) · [Traceability](P1_DOCUMENTATION_TRACEABILITY.md) · [Design](P1_UI_UX_AUDIT.md) · [Issues](P1_OWNER_ISSUE_REGISTER.md)

Name or initials __________ Date __________ Browser / zoom __________ Screen size __________
Application revision 57a5952 plus local QA edits. Use one line per feature.
Write Pass, Fail, Partial or Not Tested only after your review. An empty cell means no decision. Record functional and design decisions separately. Use issue IDs instead of private records.

| Feature and starting page | Site | Owner verdict | Date | Issue / notes |
|---|---|---|---|---|
| [AUTH-01 - User registration and login](http://127.0.0.1:55174/register) | Practice | | | |
| [AUTH-02 - Password management](http://127.0.0.1:55174/settings) | Practice | | | |
| [AUTH-03 - Role-based access](http://127.0.0.1:55174/news/operations) | Practice | | | |
| [AUTH-04 - User profile management](http://127.0.0.1:55174/settings) | Practice | | | |
| [AUTH-05 - Session management](http://127.0.0.1:55174/settings) | Practice | | | |
| [PORT-01 - Portfolio creation](http://127.0.0.1:55174/portfolios) | Practice | | | |
| [PORT-02 - Holdings management](http://127.0.0.1:55174/portfolios) | Practice | | | |
| [PORT-03 - Transaction management](http://127.0.0.1:55174/portfolios) | Practice | | | |
| [PORT-04 - Portfolio valuation](http://127.0.0.1:55174/portfolios) | Practice | | | |
| [PORT-05 - Watchlist management](http://127.0.0.1:55174/watchlists) | Practice | | | |
| [MDAT-01 - Market data collection](http://127.0.0.1:55174/markets) | Practice | | | |
| [MDAT-02 - Current price updates](http://localhost:5173/markets) | Genuine | | | |
| [MDAT-03 - Historical market data](http://localhost:5173/markets) | Genuine | | | |
| [MDAT-04 - Trading volume](http://localhost:5173/markets) | Genuine | | | |
| [MDAT-05 - Data validation](http://127.0.0.1:55174/markets) | Practice | | | |
| [ML-01 - Sentiment analysis](http://localhost:5173/intelligence/sentiment) | Genuine | | | |
| [ML-02 - Market/news anomaly detection](http://localhost:5173/intelligence/anomalies) | Genuine | | | |
| [ML-03 - Activity trend detection](http://localhost:5173/intelligence/trends) | Genuine | | | |
| [ML-04 - Model training](http://127.0.0.1:55174/intelligence/runs) | Practice | | | |
| [ML-05 - Model evaluation](http://127.0.0.1:55174/intelligence/evaluation) | Practice | | | |
| [NEWS-01 - News source integration](http://localhost:5173/news) | Genuine | | | |
| [NEWS-02 - News collection](http://127.0.0.1:55174/news/operations) | Practice | | | |
| [NEWS-03 - News categorization](http://127.0.0.1:55174/news) | Practice | | | |
| [NEWS-04 - Duplicate removal](http://127.0.0.1:55174/news/energy-import-cost-scenarios) | Practice | | | |
| [NEWS-05 - News metadata management](http://127.0.0.1:55174/news/energy-import-cost-scenarios) | Practice | | | |
| [EVENT-01 - Event identification](http://127.0.0.1:55174/events) | Practice | | | |
| [EVENT-02 - Event classification](http://127.0.0.1:55174/events/feed) | Practice | | | |
| [EVENT-03 - Entity identification](http://127.0.0.1:55174/events/pso-supply-supply) | Practice | | | |
| [EVENT-04 - Event significance](http://127.0.0.1:55174/events/pso-supply-supply) | Practice | | | |
| [EVENT-05 - Related event detection](http://127.0.0.1:55174/events/pso-supply-supply) | Practice | | | |

## Owner decisions

| Module | Functional decision | Design decision | Remaining issues | Initials and date |
|---|---|---|---|---|
| M1 Account | | | | |
| M2 Portfolio | | | | |
| M3 Market | | | | |
| M4 Intelligence | | | | |
| M5 News | | | | |
| M6 Events | | | | |

P1 decision ____________________   Date __________   Initials __________
Any conditions on approval ______________________________________________________

This sheet does not authorize a merge, release or the next milestone.
