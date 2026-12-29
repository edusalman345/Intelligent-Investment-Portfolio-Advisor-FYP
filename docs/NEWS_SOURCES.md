# Pakistan financial updates and source review

## Local use

For combined coverage apply migrations through [015](../database/migrations/015_news_uk.sql)
with the existing migrator, then set the development API process variable
`IIPA_NEWS_MODE=pakistan-public` and restart. This selects both public feeds.
Each feed has independent health, provenance, collection runs and replay.
Switch to the World Bank alone without deleting previously accepted records.

For World Bank only, apply [009](../database/migrations/009_news_world_bank.sql) with the project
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

The [adapter](../services/api/src/news-uk.ts) selects the first 100 results
for Pakistan across press releases, news stories and world news stories.
It requires both a Pakistan or Pakistani mention and financial vocabulary
in the title. Search timestamps may represent edits. Retain the first
observed version per URL with its public timestamp in the summary. Leave
publication and occurrence unknown. A public announcement event confirms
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
response is stale for current news. Only the first 20 returned projects are
requested. The first observed version per ID is retained. Classification
uses title keywords alone to avoid counting the attribution as banking
evidence. Titles outside the small vocabulary remain uncategorized.
The catalog provides no verified request quota or availability guarantee.
Each poll requests one bounded page with a 10-second timeout, a 512 KiB
decoded size limit and no redirects or automatic retry. Invalid batches,
network failures and HTTP throttling record a failed run. Prior accepted
rows remain available. Never fill gaps with fixtures.

## Other candidates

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
