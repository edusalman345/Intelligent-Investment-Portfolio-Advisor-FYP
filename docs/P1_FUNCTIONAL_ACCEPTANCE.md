# P1 functional acceptance | 2 January 2027

Private university demonstration on the integrated worktree, based on draft
#21 at fcd59bc. The local Proposal, [PRD section 6](../IFMS_PRD_v1.0.docx)
and [TRD](../IFMS_TRD_v1.0.docx) define the features. The proposal requires
source integration. No minimum number of issuers per provider, 15-day rule
or local ground-truth dataset appears in those feature requirements.
The owner accepts NEWS-01 with those limitations. The previous 25/30 includes
this decision. The five additional passes below cover functional evidence.

## Traceability

Pass means functional within this scope. It does not certify statistical
quality or release readiness. M1-M3 carry forward [prior workflow evidence](P1_INTEGRATED.md)
and the independent QA walkthrough. No new private financial writes.
Test names refer to services/api/test, its integration folder or tests/e2e.
Chrome means authenticated local inspection. The separate QA worktree edits
are identified below. No live GNews feed is used in hosted tests.

| ID and original requirement | Implementation and expected behavior | Verified behavior and evidence | Limits | Verdict |
|---|---|---|---|---|
| AUTH-01 Registration and login | Create one identity and validate credentials | Registration, protected login and sign-in again in p1.spec and auth tests | Google handoff checked, personal consent outside tests | Pass |
| AUTH-02 Password management | Change or recover and revoke old access | Auth and reset-race tests exercise token and session controls | Local delivery | Pass |
| AUTH-03 Role access | Enforce roles server-side | Authenticated investor and admin checks, anonymous and CSRF denials in gnews.spec and integration suites | No production roles | Pass |
| AUTH-04 Profile | Validate and persist owner changes | Earlier Chrome registration, profile and timezone reload | Helper sessions alone lack profile | Pass |
| AUTH-05 Sessions | Keep valid sessions and revoke access | Prior logout, current-session revoke and protected redirect, authenticated Chrome repeated here | Local cookies | Pass |
| PORT-01 Creation | Create owned USD or PKR portfolio | p1 and pkr Chrome workflows, ownership integration | Separate ledgers | Pass |
| PORT-02 Holdings | Replay quantities and costs | Ledger tests and prior disposable positions | Separate QA rounding correction in working tree | Pass |
| PORT-03 Transactions | Validate and reverse posts safely | Portfolio tests cover invalid sales, replay and concurrency, pkr.spec purchase and reversal | No brokerage | Pass |
| PORT-04 Valuation | Mark eligible holdings and flag missing prices | Prior five delayed prices reconciled in memory against independent decimal totals and returns, pkr-value tests | No stored new quotes. Separate QA rounding correction | Pass |
| PORT-05 Watchlists | Persist owned membership | pkr-watch Chrome and database tests verified add, remove and isolation | Pilot universe | Pass |
| MDAT-01 Collection | Normalize and refresh permitted observations | Earlier scheduler, cache, incremental and failure tests plus live rows | Delayed results in memory | Pass |
| MDAT-02 Current updates | Present source time and freshness | Seven delayed rows checked in Chrome and stale-price tests | No real-time guarantee | Pass |
| MDAT-03 History | Return unique dated series by range | Earlier authorized Chrome range checks for five stocks and two indices | Cold reads have intermittently returned 503 | Pass |
| MDAT-04 Volume | Display only eligible volume | Five share-volume charts and chronological inputs verified | Index volume excluded | Pass |
| MDAT-05 Validation | Exclude invalid inputs | Six PSX feature tests include invalid sessions, identity and chronology | No raw observation repair | Pass |
| ML-01 Sentiment | Score eligible titles with provenance | fpb-v1, 91 persisted public results, 35/36 transient GNews predictions in completed run | Abstain without vocabulary, headline only | Pass |
| ML-02 Anomalies | Compare activity against prior evidence | Five historical reports, observed news robust score and threshold tests, Chrome anomaly page | Sample conditional on returned stories | Pass |
| ML-03 Trends | Show lookback, direction and strength | Historical volume reports, dated chart, three deterministic directions and actual increasing sample | Insufficient issuer samples remain blank | Pass |
| ML-04 Training | Fit reproducibly and review versions | Existing restricted artifact loaded, disposable fit, failure, activation and rollback tests | No live retraining | Pass |
| ML-05 Evaluation | Compare candidates and baselines before selection | Pinned benchmark rerun, matrix arithmetic, chronological holdout counts and evaluation screen below | No local accuracy labels | Pass |
| NEWS-01 Sources | Connect supported sources with status and provenance | Four existing sources plus GNews, source filters and external links verified | Includes curated references, discovery is not verification | Pass |
| NEWS-02 Collection | Poll and manually replay idempotently | 15-minute public schedule, four-hour GNews schedule, manual replay, shared quota and 429 checks | GNews cache resets on restart | Pass |
| NEWS-03 Categorization | Classify with method and abstain if unsupported | Seven categories, Unknown, conflict priority, genuine issuer references, eight filter options and PostgreSQL replay | Rule coverage, no statistical accuracy claim | Pass |
| NEWS-04 Duplicates | Canonicalize exact and similar stories with evidence | External ID replay, canonical links, cross-source grouping, short titles, magnitude/status negatives, repeated 36 distinct URLs | Heuristic, precision and recall unknown | Pass |
| NEWS-05 Metadata | Preserve dates, issuers and provenance | Five issuer filters, 8 linked references, 21 timestamped archive stories and original links | No inferred publication dates | Pass |
| EVENT-01 Identification | Extract evidenced developments | 90 stored events, 8 issuer links and no forced GNews trigger, events tests | Headline claims unconfirmed | Pass |
| EVENT-02 Classification | Assign category from evidence | Eight type filters and genuine earnings, dividends, policy and other classes in Chrome | Rule-based | Pass |
| EVENT-03 Entities | Resolve companies and preserve uncertainty | Eight joined reports, links to all five issuers and negative alias tests | Ambiguous names withheld | Pass |
| EVENT-04 Significance | Explain score contributions | Sentiment factors, evidence drill-down and deterministic 0.55 check | No causal claim | Pass |
| EVENT-05 Relations | Link developments and retain sources | Four links and related navigation in Chrome, replay-safe graph tests | Additional QA guard for undated pairs remains separate | Pass |

## What the sample measures

The calendar method needs 15 consecutive attested days because it compares
two seven-day periods and scores the latest count against 14 earlier days.
No source search established that completeness. It remains gated.

The separate observed-counts-v1 method measures stories per observed PKT
date, conditional on at least one story. Exclude missing times, duplicate
reports, unfinished searches and dates still inside the 12-hour availability
delay. Limit history to 30 days. The last eight eligible dates permit two
equal four-observation blocks and a seven-observation median that excludes
the target. The median limits the influence of one large count. Divide
the residual by max(1, 1.4826 times median absolute deviation) so a flat
baseline does not imply infinite certainty. Flag absolute scores at least
three. Compare totals, with changes under 15% stable. These descriptive
thresholds are not calibrated probabilities. Gaps, source changes and
uneven search coverage prevent claims about all days or market impact.

In a completed search, GNews, BIS and GOV.UK contributed. The last eight
counts were 2, 1, 1, 1, 2, 3, 2, 3 from December 19 through January 1.
Median 2 and MAD 1 give (3 - 2) / 1.4826 = 0.6745, below 3. Totals 5 and
10 give +100%, increasing. OGDC had three observed dates and PSO two.
The other three had none. Every issuer correctly withheld a result.
The Chrome chart and scope selector were exercised on both signal pages.
A separate startup hit HTTP 429 and exposed insufficient data. The final
guard keeps partial batches out of this calculation. Never interpret a
shorter sample or missing dates as falling activity.

## Search and evaluation evidence

The completed GNews sample had 36 unique URLs on 19 dates. OGDC 6, PSO 2,
LUCK 0, HBL 0, SYS 0 are mentions, potentially in descriptions. The
bounded follow-up used three manual slots. No LUCK or SYS matches and two
HBL sports results. An excerpt beginning with a canonical name can now
match even when the title precedes it. Do not relax geographic or ticker
checks. One title had no known model tokens. Two titles contained triggers,
two contained assertion verbs, and their intersection was empty. No event
was justified. Existing public references supplied positive event evidence.
See [source and quota rules](GNEWS_LOCAL.md).

The in-memory pinned Financial PhraseBank unanimous rerun matched
[the frozen report](../services/analytics/benchmark.json) except elapsed
time. Training, validation and test sizes were 1558, 229 and 472.
Count NB won by validation macro F1 (0.815557 versus logistic 0.801087).
Its held-out accuracy was 84.11%, macro precision 83.77%, recall 73.03%
and F1 75.99%. Majority accuracy was 63.56%, F1 25.91%. Logistic test
accuracy was 89.41%, F1 85.77%. Do not reselect on test performance.
Rows actual, columns predicted, negative/neutral/positive, Count NB matrix
[[31,10,22],[0,284,16],[2,25,82]]. tools/check-review.py checks aggregate
and per-class arithmetic. Chrome showed the matching selected accuracy.

Five authorized historical forest reports supplied 761/263/263 chronological
windows. Holdout flags were 8 versus comparator 36. These are alert counts.
No correctness rate follows without independent labels. The existing robust
volume model remains a separate artifact. [Reviewer guidance](P1_REVIEW.md)
covers the outstanding Pakistan-specific statistical studies.

## Reproduction and limits

Use existing Node 24 and Python environments. Run npm test, npm run
typecheck, npm run lint, npm run build and python -B tools/check-review.py.
Use the existing disposable database configuration for the integration suites
news, events, intelligence and real-intelligence, and Chrome specs news,
gnews, intelligence (including the observed activity step) and events. Include the six test_features
checks in tools/psx. Actual GNews and archive checks use the private local
account. No raw articles, labels, model files or credentials belong in Git.

The separate QA branch work remains local. This change incorporates the
relevant news false-merge fix and tests. Ledger rounding, undated event
relations, the World Bank test locator and profile-session test remain in
the ongoing QA worktree. No critical or high-severity open QA finding was
reported. The matrix describes functional acceptance, not closure of all
QA or production approval.
