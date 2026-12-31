# P1 integrated demonstration and acceptance

Local academic scope, 31 December 2026. Tests use the branch based on
194d86c. No new dependencies. See [market limits](FREE_MARKET.md),
[news sources](NEWS_SOURCES.md), [ML](M4_LOCAL.md) and
[event evidence](M6_LOCAL.md). No production readiness or redistribution
rights are implied.

## Feature matrix

Complete means demonstrated within the approved localhost scope. External
identity provider tests use mocks. Independent evaluation remains separate
from functional tests.

| Feature | Status | Evidence or limitation |
| --- | --- | --- |
| AUTH-01 Registration and login | Complete | Disposable Chrome registration and sign-in |
| AUTH-02 Password management | Complete | Change and recovery regression tests |
| AUTH-03 Roles | Complete | Administrator route and anonymous access checks |
| AUTH-04 Profile | Complete | Account regression suite |
| AUTH-05 Sessions | Complete | Restart, revocation and protected access |
| PORT-01 Creation | Complete | Disposable PKR and USD workflows |
| PORT-02 Holdings | Complete | Persisted positions and exact cost basis |
| PORT-03 Transactions | Complete | Replay, reversal, isolation and concurrency tests |
| PORT-04 Valuation | Complete | Actual delayed quotes and disposable ledger reconciled in memory |
| PORT-05 Watchlists | Complete | Persisted pilot universe and owner isolation |
| MDAT-01 Collection | Complete | Scheduled cache and incremental retrieval |
| MDAT-02 Current updates | Complete | Delayed quotes and freshness |
| MDAT-03 History | Complete | Seven authorized instruments with range selection |
| MDAT-04 Volume | Complete | Five share-volume charts, index semantics withheld |
| MDAT-05 Validation | Complete | Outage, stale and identity regressions |
| ML-01 Sentiment | Complete | Saved fpb-v1 scores and issuer matches |
| ML-02 Anomalies | Partial | Five forest reports, insufficient publication coverage |
| ML-03 Trends | Partial | Historical volume changes, no complete news window |
| ML-04 Training | Complete | Prior real fit, activation, rollback and restored active model |
| ML-05 Evaluation | Partial | Existing benchmark and chronological results, local labels outstanding |
| NEWS-01 Sources | Partial | Four feeds or catalogs plus SYS link discovery only |
| NEWS-02 Collection | Complete | Startup, scheduled, manual replay and persistence |
| NEWS-03 Categories | Partial | Rules and abstentions, independent scoring pending |
| NEWS-04 Deduplication | Partial | Idempotence and similarity checks, independent scoring pending |
| NEWS-05 Metadata | Complete | Canonical evidence, source links and reviewed issuer associations |
| EVENT-01 Identification | Complete | Document and assertion checks, proposals distinguished |
| EVENT-02 Classification | Complete | Financial classes and reporting-only scope |
| EVENT-03 Entities | Complete | All five companies and supporting institutions |
| EVENT-04 Significance | Complete | Factor breakdown, unmatched market timing contributes zero |
| EVENT-05 Relations | Complete | Four visible links, policy-series navigation verified |

## Demonstration

1. Use disposable browser and integration databases only. With the existing
   test configuration run npm run test:e2e -- tests/e2e/p1.spec.ts
   tests/e2e/pkr.spec.ts tests/e2e/pkr-watch.spec.ts tests/e2e/news.spec.ts
   tests/e2e/intelligence.spec.ts tests/e2e/events.spec.ts as one command
   while the private services are stopped. This suite uses fixtures.
2. Restore the approved development launcher with the existing restricted
   volume store and valuation grant. Sign in at http://localhost:5173.
   In Markets select each historical instrument and a December 2026 range.
   Inspect delayed timestamps, missing values and equity-only volume.
   Do not enter demonstration transactions into the authorized account.
3. News operations shows collection status and SYS discovery. Look for
   the verified company in Financial News, then inspect its linked headline
   under Intelligence, Sentiment. Inspect the Anomalies and Trends coverage
   warning. Runs and Evaluation show the existing fits without retraining.
4. In Events filter by issuer, open the significance factors and original
   news evidence. The policy statements illustrate related navigation.
   Market context is separate from a claim about event impact.

## Review and reproducibility

Use python -B tools/review-packet.py .tmp <new-private-folder> only for
a new blank copy. Never overwrite reviewer submissions. The generator
copies allowlisted CSVs and instructions and checks source identity.
Keep the private prediction snapshots separate. Follow START-HERE.txt.
After adjudication, use copies of the original frozen review folders and
replace only the corresponding CSVs with Final submissions. Follow
[sentiment](SENTIMENT_EVALUATION.md) and [news](NEWS_EVALUATION.md)
scoring instructions. Retain model versions, label decisions and scores.
Do not retune against these cases. Market anomaly labels require an
independent authorized review of the held-out sessions, separate from
these headline and event sheets. Never infer accuracy from alert counts.

For rollback restore the parent revision and restart the local app.
The extra discovery cache expires with the process. No migration required.
