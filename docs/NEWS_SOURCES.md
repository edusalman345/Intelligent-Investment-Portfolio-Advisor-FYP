# Pakistan financial updates and source review

## Local use

For combined coverage apply migrations through [017](../database/migrations/017_news_pakistan.sql)
with the existing migrator, then set the development API process variable
`IIPA_NEWS_MODE=pakistan-public` and restart. This selects the two government and development feeds, BIS and the curated Pakistan catalog.
Each feed has independent health, provenance, collection runs and replay.
Switch to the World Bank alone without deleting previously accepted records.

For World Bank only, apply all migrations including [017](../database/migrations/017_news_pakistan.sql) with the project
migrator on a disposable development database. Set the API process variable
`IIPA_NEWS_MODE=world-bank-pk` in development and restart. The usual startup
and 15-minute collector and authenticated admin replay use the same adapter.
Unset the variable to restore the synthetic demonstration. Unknown modes
fail closed. Production cannot select the external feed. Each mode reads
only its own sources, articles and collection history. No account, paid
subscription or credentials are required.

## UK government announcements about Pakistan

The [Search API](https://www.gov.uk/api/search.json?filter_world_locations=pakistan&filter_content_store_document_type=press_release&filter_content_store_document_type=world_news_story&filter_content_store_document_type=news_story&order=-public_timestamp&count=100&fields=link,title,public_timestamp,content_store_document_type)
returns government news metadata. See [GOV.UK feed and reuse terms](https://www.gov.uk/help/terms-conditions#using-govuk-content).
Contains public sector information licensed under the
[Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
Use only public Crown news metadata. Do not collect third-party articles,
images, contact details, body text, logos or claims of endorsement.

The [adapter](../services/api/src/news-uk.ts) reads up to three pages of 100 results
for Pakistan across press releases, news stories and world news stories.
It requires both a Pakistan or Pakistani mention and financial vocabulary
in the title. Search timestamps may represent edits. Retain the first
observed version per URL with its public timestamp in the summary. Leave
publication and occurrence unknown in storage. M4 separately checks the
[GOV.UK Content API](https://docs.publishing.service.gov.uk/content-schemas/news_article.html)
in development for a matching title, document type, path and first_published_at
no later than discovery. Up to 25 sequential requests per scheduled run use
fixed government paths, bounded responses, no redirects and backoff on 429
or 503. The process caches only the lookup identity and timestamp. A failure
leaves the publication time unknown. A public announcement event confirms
only government reporting. For example, seeking investment does not confirm
a completed investment. No ticker mappings, price impact or labels follow
from a mention. The same request bounds as the World Bank adapter apply.
No quota or completeness guarantee was verified. Keyword filters may miss
stories and include marginal matches. The adapter requires no credentials.

## World Bank evidence and limits

The [World Bank Projects & Operations catalog](https://datacatalog.worldbank.org/search/dataset/0037800/world-bank-projects-operations)
lists this public dataset under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
IIPA uses the [Projects API](https://search.worldbank.org/api/v2/projects?format=json&countrycode_exact=PK&rows=20&fl=id,project_name,boardapprovaldate,countrycode&sort=boardapprovaldate&order=desc)
to select Pakistan project names, links and board approval dates and generate
attributed summaries. [Board approval](https://thedocs.worldbank.org/en/doc/a63d7e40de1c13802a096eddf6d105bb-0290012023/original/Bank-Directive-Investment-project-financing.pdf)
is distinct from signing, disbursement and publication. The publication field
stays null. Discovery and ingestion times reflect actual collection.
No inference of issuer exposure, market reaction or price impact is warranted.
These are historical financial updates derived from public records. They do
not provide independent journalism, corporate disclosures or live PSX news.

On 2026-12-28 a local Node smoke test with the [adapter](../services/api/src/news-world-bank.ts)
accepted 20 records spanning 2022-06-07 through 2024-12-12. The observed
response is stale for current news. Initial collection now reads up to three pages of 20 projects. The first observed version per ID is retained. Classification
uses title keywords alone to avoid counting the attribution as banking
evidence. Titles outside the small vocabulary remain uncategorized.
The catalog provides no verified request quota or availability guarantee.
Each public source has a 20-second timeout, a 512 KiB decoded limit per page and no redirects or automatic retry. Invalid batches,
network failures and HTTP throttling record a failed run. Prior accepted
rows remain available. Never fill gaps with fixtures.

## Pakistan coverage in M5

The [BIS RSS directory](https://www.bis.org/rss) publishes a
[central bank speech feed](https://www.bis.org/doclist/cbspeeches.rss).
Under the [BIS terms](https://www.bis.org/about/terms-conditions) this private
academic reader keeps only the linked title, attributed publication metadata
and an original source note. The description must explicitly mention the
State Bank of Pakistan. BIS publication time is distinct from delivery.
Do not infer a rate change from a speech. No full text or attachments.

[The curated catalog](../services/api/src/news-pakistan.ts) contains original
factual notes with source URLs from issuers, the Competition Commission,
Press Information Department and SBP. Document and decision dates remain
distinct from publication. These are manually reviewed references. Replaying
the catalog never scrapes the linked pages or discovers new filings.
The [PSO copyright notice](https://www.psopk.com/en/copyright) is one
reason to exclude copied publisher text. No PSX announcements are used.

The development collector runs at startup and every 15 minutes. Admin
requests use the same bounded adapters. Pagination stops after a page with
an already annotated external ID or at the three-page cap. This favors
recent entries and can miss late edits or older records. No full archive
coverage is claimed. HTTP 429 or 503 triggers a process-local cooldown of
at least a minute honoring Retry-After. Existing observations survive failure.

The M5 routes read separate immutable annotations. M4 and M6 retain their
existing source restrictions. Rule categories include Unknown and do not
estimate probabilities. Sector links come from the issuer directory.
Duplicate IDs are suppressed. Canonical URLs remain unique. Cross-source
matches require consistent issuers, numeric evidence, direction and category,
dates within 48 hours and high title overlap. The M5 view groups similar
reports without erasing source records. See [blind evaluation](NEWS_EVALUATION.md).
Do not infer precision or recall from replay counts.

## Other candidates

- [NewsAPI Developer](https://newsapi.org/pricing) has a delayed development
  tier. It requires registration and does not independently establish publisher
  storage and demonstration rights. No key is needed for the current sources.
- [Dawn terms](https://www.dawn.com/terms/) require further clarification for
  collecting and sharing publisher content in a university demonstration.


- [GDELT](https://gdeltproject.org/about.html) provides free datasets with
  attribution. [DOC](https://gdeltproject.org/data.html) discovery does not
  establish rights to reuse publisher text. Two English Pakistan PSX/SBP DOC
  requests timed out locally. Coverage, quota and reliability remain unverified.
- [PSX](https://www.psx.com.pk/psx/product-and-services/data-services-vending)
  requires applicable rights for corporate announcements. The supplied
  historical workbook approval does not establish this permission.
- [SBP](https://www.sbp.org.pk/) is relevant for monetary policy. Reuse
  terms, automated access, rates and costs for a specific feed remain
  unverified. No scraping or full-text collection was enabled.

## P1 issuer discovery

The [Systems Limited sitemap](https://www.systemsltd.com/sitemap.xml) is
listed in its [robots file](https://www.systemsltd.com/robots.txt).
The development public-mode collector checks the fixed index at most
hourly during scheduled collection. It filters official newsroom paths
for the explicit issuer name and financial or corporate terms. Only the
administrator operations view lists candidate links. Repeated links retain
first discovery within the process. A failed refresh preserves prior links,
honors Retry-After and marks them unavailable. No story text, attachments
or database records are collected from these links. Sitemap modification
time cannot establish publication. These candidates never enter analysis.

The focused check found no equivalent article inventory in the Pakistan
State Oil or Lucky Cement sitemaps. HBL discovery did not resolve and
OGDCL crawler restrictions were respected. Business Recorder returned 403.
The GDELT company query failed. No alternate access path, paid service or
PSX announcement route was enabled. The coverage gate still requires all
canonical records dated and 15 consecutive verified complete Pakistan days
across the enabled source set, with prior activity. A sparse sample cannot
be converted into a zero-filled daily series.
