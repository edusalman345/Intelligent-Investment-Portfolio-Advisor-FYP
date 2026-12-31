# Free announcement sources for academic localhost use

## Company announcements

Data by PSX Lens (psxlens.com). The [provider license](https://psxlens.com/license)
allows attribution-based use under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
and expressly reserves exchange rights. Confirm applicable
[PSX terms](https://www.psx.com.pk/psx/product-and-services/data-services-vending)
before enabling. Historical workbook permission alone does not establish
announcement rights. The adapter selects and normalizes metadata, without
copying PDFs, retrieving their contents, or inferring event dates.

Use [the per-symbol API](https://api.psxlens.com/openapi.json) with the
fixed five-equity allowlist and a maximum of five records each. A probe of
the generic route with a symbol query returned unrelated issuers. The
per-symbol path returned the requested issuers. No API key, signup or
published numeric cap beyond abuse protection. Ten-second deadline and
64 KiB per response. No retries on throttling. Only date-aligned
publication records with matching PSX provenance pass. Unsafe or absent
attachment links appear as unavailable. The day is validated against
Asia/Karachi. No precise publication clock is inferred.

## State Bank of Pakistan

Direct SBP policy notices remain manual at the [press centre](https://www.sbp.org.pk/press-release)
and [monetary policy communications](https://www.sbp.org.pk/our-operations/monetary-policy/monetary-policy-communications).
SBP disclaimer and robots probes returned HTTP 403. Do not automate this
site without approved access and reuse terms.

Bank for International Settlements (2024). Central bank speeches, 2025.
[Download and citation guidance](https://www.bis.org/speeches/central-bank/download)
and [BIS terms](https://www.bis.org/about/terms-conditions). Noncommercial
use only. To reproduce the reviewed references, open the annual 2025 CSV
archive, filter speaker Jameel Ahmad, and verify governor, date and title
against the individual BIS pages. The original content can be found at
[BIS for 3 December](https://www.bis.org/review/r251211a.htm) and
[BIS for 2 December](https://www.bis.org/review/r251211b.htm).
Both appeared on BIS on 11 December 2025. These are static historical
speech references. They do not imply changes in the monetary policy rate.
No speech bodies or bulk downloads are needed at runtime.

## Additional coverage

The [GDELT DOC API](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/)
did not deliver a usable Pakistan financial metadata response during this
check. No publisher content was collected. [Dawn terms](https://www.dawn.com/terms/)
limit use to personal, non-commercial purposes absent written permission.
Obtain explicit university display and automated processing rights before
adding any such feed.

Run node --import tsx --test services/api/test/news-free.test.ts for
isolated checks of malformed records, throttling, size limits and links.

## Application wiring

Leave IIPA_ANNOUNCEMENTS_UNTIL unset without separate PSX consent. This
server-only variable accepts an explicit ISO time with offset, bounded
by the approved expiry. The local administrator endpoint uses the same
restrictions as delayed data and an independent one-minute cache.
Company announcements never enter the news or event tables automatically.

The M5 catalog now includes original factual references for [October](https://www.sbp.org.pk/assets/documents/press-release/PR-26-Oct-2026-Eng.pdf)
and [December](https://www.sbp.org.pk/assets/documents/press-release/PR-14-December-2026.pdf)
2026 policy releases. The two older BIS speech links remain curated. See [M5 sources](NEWS_SOURCES.md) for the separate RSS feed.
The new source date filter uses attributed World Bank approval dates and
GOV.UK public update times from the adapters. An unknown publication date
stays unknown. The bounded public adapters poll at startup and every 15
minutes during local development. No provider availability guarantee or
numeric public rate limit was inferred from successful requests.
