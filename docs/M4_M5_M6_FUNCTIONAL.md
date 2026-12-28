# M4, M5 and M6 functional handoff

The [university feature inventory](../apps/web/src/foundation/modules.ts), [PRD](../IFMS_PRD_v1.0.docx),
[TRD](../IFMS_TRD_v1.0.docx) and [acceptance plan](P1_FINAL_IMPLEMENTATION_PLAN.md#acceptance-criteria)
govern these features. Each row below describes a functional check with synthetic inputs.
The larger accuracy and source gates in the plan remain unverified.

## Functional acceptance

| Feature | What the implementation and tests exercise |
| --- | --- |
| ML-01 sentiment | Fit multinomial naive Bayes to nine synthetic English examples. Store label and score or abstention with article reference, evaluation time and version. |
| ML-02 anomaly | Compare a closing price, volume or canonical news count with earlier observations using median and median absolute deviation. Report magnitude, coverage and missing evidence. |
| ML-03 trend | Compare activity in two halves of an observed window. Show direction, relative change, dates and observations without filling gaps with zeroes. |
| ML-04 training | Admin starts a bounded Python batch. Persist inputs, configuration, artifact hash, results and failures. Identical inputs produce identical outputs. |
| ML-05 evaluation | Store holdout metrics and class counts. Compare runs, reject failed activation, activate an eligible batch and restore a previous batch with an append-only review. |
| NEWS-01 sources | Three allowlisted local sources include one deliberately unavailable feed. Reject unknown source IDs and malformed inputs. Handle timeouts, access errors and throttling. |
| NEWS-02 collection | Development and test servers collect on startup and every 15 minutes. Admin collection replays a source. Run counts and failed attempts survive refresh. |
| NEWS-03 categorization | Assign a category by keyword share with version and confidence. Abstain on ties and unsupported topics. |
| NEWS-04 duplicates | Serialize matching. Check source ID and external ID, canonical URL, then title token Jaccard similarity for a shared issuer within 48 hours. Nine reports yield eight canonical articles. |
| NEWS-05 metadata | Preserve references, ticker associations and separate publication, discovery and receipt times. Test unknown dates, date filters and source aliases. |
| EVENT-01 identification | Detect asserted triggers with field offsets. Reject opinions and future evidence. Allow distinct topics in a single report. |
| EVENT-02 classification | Versioned English trigger rules produce typed candidates, confidence and an insufficient-evidence state. |
| EVENT-03 entities | Match company and macro aliases with exact mentions, preserve ambiguous and unresolved names and avoid guessing asset IDs. |
| EVENT-04 significance | Score category, resolved scope and measured changes. Disclose missing corroboration. No portfolio holdings or user-specific relevance enter the score. |
| EVENT-05 relations | Persist ordered pairs with evidence and confidence for co-reported events or shared issuers within 30 days. Test three links among five events and reject reversed duplicates. |

## Run and inspect

Use Node 24, Python 3.13 and an isolated PostgreSQL test environment. Install with
`npm ci`. The existing migrator applies 006 news sources, articles and runs, 007
intelligence batches and reviews, then 008 detected events and relations. No change
to 001, 002, 004 or 005. Keep the primary checkout's proposed 003 separate.
See the [test harness](../tools/psx/check.py) for fresh disposable testing.

With the migrated development stack running, open Modules then News or Event
Detection. In Intelligence an administrator must first select Model training,
train synthetic models, then inspect Model evaluation and activate an eligible
batch. Signals are snapshots. Retrain and review after input changes. A failed
event refresh leaves news committed and shows a retry message. Retrying the
collection refreshes events even when no additional articles are accepted.

All paths below use `/api/v1`, an authenticated session and the shared response
envelope. POST requires exact Origin, CSRF and administrator role.

| Module | Authenticated GET | Admin GET | Admin POST |
| --- | --- | --- | --- |
| M5 | `/news`, `/news/:id` | `/news/operations` | `/news/collections` with sourceId |
| M4 | `/intelligence/signals` | `/intelligence/models` | `/intelligence/train` with an empty object, `/intelligence/activate` with runId |
| M6 | `/events`, `/events/:id` | None | None. Collection triggers processing. |

The [training fixture generator](../tools/psx/training_fixture.py) generates its own
temporary workbook and passes it through the existing importer parser. Its test
reconstructs all 300 observations for five simulated series. These are invented
weekdays and prices. The private history view still denies ML eligibility.
No connection to an existing historical database, private table grant or official
file is required. M4 fits price baselines on historical windows. It does not
forecast future prices. The Python analytics package executes locally as a
time-limited child process over stdin. It needs the source tree and Python,
without a new network service. The existing EC2 archive excludes analytics.
Training from that archive remains unavailable pending a separate release review.
Production does not schedule synthetic collection.

## Source evaluation and limits

- [GDELT GAL](https://blog.gdeltproject.org/announcing-the-gdelt-article-list-rss-feed/)
  is the preferred public metadata discovery candidate. Separate discovery from publisher
  timestamps. Confirm permitted fields, publisher rights, rate limits and coverage
  before automated ingestion. No publisher text was fetched.
- [SBP monetary policy communications](https://www.sbp.org.pk/our-operations/monetary-policy/monetary-policy-communications)
  provide primary policy decisions. Use dated statements for corroboration once
  permitted. No stable automated feed or redistribution rights have been established.
- [PSX PUCARS](https://www.psx.com.pk/psx/product-and-services/data-services-vending)
  is the preferred issuer disclosure reference. Obtain explicit rights and terms
  before machine access or redistribution. No academic exemption is assumed.
- [Source registry](DATA_SOURCE_REGISTRY.md) and [PSX safeguards](PSX_C3_PREPARATION.md)
  remain applicable. No external keys, paid integrations or source permissions were added.

Real-source operation, the 24-hour polling pilot, licensed retention and deletion,
independent Pakistan-specific labels, accuracy thresholds and FinBERT comparison
are outstanding. Nine synthetic sentiment holdout examples and six synthetic
replay windows test the evaluation machinery only. The rules cover a limited
English vocabulary. M7 and later modules retain their development-only examples.
Legacy M6 example IDs remain isolated from the functional event feed.

## Verification

Combined implementation at `c69efc7` on top of PR #8 at `0832768`.
Local checks during implementation passed with `npm run lint`, `npm run typecheck`,
`npm run test` (76 web and 39 API), `npm run build`, Python
`pytest -W error` (nine analytics tests), Ruff and
`python -m unittest discover -s deploy/ec2/tests -p test_archive.py` (10).
`python tools/psx/check.py --app` passed 59 database and 37 synthetic tests
on disposable PostgreSQL. The three module integration suites were repeated
after fixing downstream failure reporting. `npm run test:e2e -- events.spec.ts news.spec.ts intelligence.spec.ts`
passed 10 browser checks after the date filter and retry test fixes.
The final percentage parsing correction passed targeted detector tests.
The first full browser run at `5a222ca` exposed a navigation race in the
sentiment test and duplicate Strict Mode session reads consuming the login
rate limit. The test now waits for the correct screen. The session provider
skips an already unmounted effect and checks each new visitor separately.
Server security limits remain unchanged. A strict mount regression test and
type checks passed. The subsequent full run reached the general API rate
limit during sign-out. The shared resource loader now skips reads on an
already discarded mount. All 78 web tests passed, including retry after an
outage. The full local `npm run test:e2e` run passed 58 with one real-provider
skip on a fresh disposable cluster. See [draft #9](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/9)
for the final combined checks. No staging, deployment,
persistent migration or real-data evaluation. Require human database and
security review and owner approval. Leave the branch unmerged to abandon it.
Any future persistent rollout requires a backup and tested recovery plan.
Preserve applied checksums and use forward fixes.
