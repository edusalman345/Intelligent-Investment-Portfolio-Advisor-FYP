# Zero-budget PSX delayed data

## Access and attribution

[PSX Lens](https://psxlens.com/developers) supports anonymous developer
requests. No registration, API key or subscription is needed for these routes.
The [provider license](https://psxlens.com/license) describes CC BY 4.0 with
the credit **Data by PSX Lens (psxlens.com)** and reserves underlying exchange
rights. Preserve the credit, link to the license and identify filtering and
formatting changes. Check the [exchange notice](https://www.psx.com.pk/psx/product-and-services/data-services-vending)
before display. Ask marketdatarequest@psx.com.pk for written no-cost academic
permission for delayed prices, volumes, index levels, rolling end-of-day history,
one-minute application caching and named-user classroom display via PSX Lens.
Check announcements separately. Existing workbook permission does not extend
to this feed. Keep IIPA_DELAYED_UNTIL unset until approval. Once granted,
use a server-side ISO timestamp with explicit timezone at or before its expiry.
For this private academic demonstration only, the owner also confirmed
delayed equity valuation and unrealized P/L. Set IIPA_PKR_VALUATION_UNTIL
in the API process to the approved ISO cutoff. Both deadlines must be
current. The named local administrator must own the portfolio. The server
excludes stale or missing equity quotes, reports partial values and omits
aggregate return when incomplete. Percentages use the remaining cost of
open positions, including purchase fees. Cash stays separate. Transaction
snapshots never receive the feed. No new price storage, announcements,
trading, redistribution or ML use is authorized.

## Developer validation

Anonymous requests to the [documented API](https://api.psxlens.com/openapi.json)
returned HTTP 200 for each of the five equity quotes, the daily OHLCV batch
and index levels. Tested on 31 December 2026 PKT. Provider timestamps were
delayed through 30 December. A bounded daily query returned five sessions per
equity from 23 through 30 December inclusive. Some quote volumes were absent
even when the historical endpoint returned daily volume. Preserve nulls.
Index detail titles confirmed KSE100 and ALLSHR (KSEALL). Only levels are
used, in points. Provider response headers advertised 120 requests per minute.
No load test or paid registration was performed.

The authenticated local market read uses five quote requests, one unadjusted
price batch and one indices request. Call the market route with an inclusive
since date within 30 Pakistan calendar days to read a rolling delta.
The default is seven calendar days. One in-memory batch serves all such
filters for at most 60 seconds. The development reader polls every 25 seconds
while display permission remains valid. Incremental requests overlap the last
common equity session, refresh the full window after 30 seconds and respect
Retry-After. Duplicate dates are replaced. Failed quotes remain explicitly
stale until their original expiry. There is no persistent backfill. Validate
freshness from the source times, never the local request time. A missing
history means unavailable data or no eligible sessions. No fixture fallback.
Run node --import tsx --test services/api/test/psx-free.test.ts for isolated
validation without network calls.

## Alternatives

[pyPSX](https://docs.pypsx.com/faq/) leaves underlying redistribution rights
to the developer. [psxdata](https://github.com/psxdata/psxdata) publishes
open-source tooling without establishing exchange permissions.
[BSL](https://www.bsl.com.pk/trading-apis/) describes delayed data and
adjusted daily history by agreement but no confirmed zero-cost access.
No accounts or alternate data feeds are required to run the existing pilot.
