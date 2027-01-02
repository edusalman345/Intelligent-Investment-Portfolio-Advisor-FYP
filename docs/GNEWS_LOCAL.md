# Private GNews search

The [Free plan](https://gnews.io/pricing) is for noncommercial use. Review the
[terms](https://gnews.io/legal/terms-of-service), especially 6.2 and 7.
Publisher rights remain separate. Limit this to private, noncommercial
development. Cache attributed headlines and links in process for up to one
day. Never store bodies, images or provider results in PostgreSQL or use
them for training. No redistribution or exports. No automatic plan changes.

## Setup on the existing Windows demonstration host

Run `& .\tools\save-gnews.ps1` in Windows PowerShell from the integrated tree.
Type the key only into the private prompt. This uses user-bound Windows
encryption in the existing private directory outside Git. Keep its ACLs.
The ignored demonstration launcher reads this file only for API startup.
For a separate installation supply GNEWS_API_KEY privately to the API process
and IIPA_GNEWS_ACCOUNTING as an absolute private SQLite path shared by all
runs using this account. Never set either in Vite, scripts, CI or Git.
Use installed Node 24. Enable only development on 127.0.0.1 with
IIPA_NEWS_MODE=pakistan-public. Disable by omitting the API key and restarting.
Keep the accounting file even when restarting or rolling back.

## Verification

Open News as an authenticated investor. The GNews panel shows matches,
publisher URLs, ISO publication times, fpb-v1 results when available,
headline event candidates and significance. Only administrators can
request a collection with CSRF. Failed requests preserve unexpired results.
A missing panel means the server has no enabled collector.
Use the GNews dashboard to verify actual plan and account-wide usage.
No other client should consume this account's quota.

Search English titles and descriptions worldwide for Pakistan-specific matches using the
[search API](https://docs.gnews.io/endpoints/search-endpoint). Each startup
and four-hour cycle uses up to five company and one general first pages.
Separate daily caps are 30 company, 10 general, 40 historical continuation
pages and 20 manual including their pagination. Reserve before dispatch,
including failures. SQLite holds timestamps, buckets and cooldowns only.
UTC reset. Space attempts by at least 1.1 seconds. No automatic immediate
retry. The former standalone live probe is disabled to avoid double spending.

First scans look back just under 30 days, excluding the most recent 12 hours
plus one minute. Completed queries resume with one hour of overlap and
refresh history after 20 hours. Restart discards the cache and cursors.
Only validated, deduplicated results enter analysis. Provider truncation,
unstable pages and quota exhaustion can leave gaps. Fixed search filters
also miss unindexed stories. A search with no hits cannot establish a zero
publication count. No automatic completeness attestation is available.
The full-calendar activity gate still requires 15 independently verified
consecutive complete PKT days. Headline events indicate reporting only.
No market impact or accuracy claims.

[Updated functional acceptance](P1_FUNCTIONAL_ACCEPTANCE.md) covers observed
publication dates and excludes partial search batches from the activity sample.

## Historical acceptance at PR #21

On January 2, 2027 the Free configuration was accepted. The dashboard
plan itself was not inspected. An initial Pakistan-publisher-only title
search was too narrow. A wider English search using title and description
returned matches. Descriptions are discarded after association. Chrome
verified five filters, 36 distinct links, 19 PKT dates, six OGDC and two
PSO matches. The other three had no verified matches. These are textual
mentions, not confirmed corporate actions. An administrator replay retained
36 unique URLs. 35 headline scores, nine non-Unknown categories, no event
triggers. No complete-day attestation or anomaly/trend inference.
Across startup, restart, pagination, five additional bounded discovery
checks and manual replay, accounting recorded 10/2/2/11 attempts
(company/general/history/manual). No change to the [P1 baseline](P1_INTEGRATED.md). NEWS-01, NEWS-03,
NEWS-04, ML-02, ML-03 and ML-05 remain partial. Remaining features retain
their prior demonstration status, subject to the separate ongoing QA review.
