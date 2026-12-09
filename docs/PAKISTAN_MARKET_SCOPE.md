# Pakistan-first market scope

**Team-requested refinement · 2026-12-09 · Supervisor confirmation pending where applicable**

IIPA will initially analyze PSX-listed equities, sectors and paper portfolios. It will use domestic and international news, geopolitical events, commodity prices, USD/PKR and selected economic indicators as external evidence. The broader roadmap retains all **12 approved modules and 60 approved features**. Phase 0 covers planning and source verification. The next implementation work is the P1 Final slice (M4–M6 and the intraday enhancement), with narrowly scoped M2/M3 compatibility needed for PSX. M7–M12 keep their existing milestone gates. Brokerage, order placement and trade execution remain outside scope. local Proposal (Proposal.pdf) · [PRD §§6 and 10](../IFMS_PRD_v1.0.docx) · [TRD](../IFMS_TRD_v1.0.docx) · [Revised plan](P1_FINAL_IMPLEMENTATION_PLAN.md)

## Pilot universe

Use `(exchange, symbol)` to resolve asset identity and keep stable UUIDs. The investment universe consists of the five PKR equities below; providers may use distinct symbols or namespaces. KSE-100 is a benchmark measured in index points and cannot be selected as a portfolio holding. Keep published `KSE100` total-return and `KSE100PR` price-return series distinct and use a like-for-like comparison when displaying relative performance.

| PSX symbol | Official issuer | Official sector | Dictionary aliases to validate |
| --- | --- | --- | --- |
| OGDC | Oil & Gas Development Company Limited | Oil & Gas Exploration Companies | OGDCL, Oil and Gas Development Company. [PSX](https://dps.psx.com.pk/company/OGDC) |
| PSO | Pakistan State Oil Company Limited | Oil & Gas Marketing Companies | Pakistan State Oil. [PSX](https://dps.psx.com.pk/company/PSO) |
| LUCK | Lucky Cement Limited | Cement | Lucky Cement. [PSX](https://dps.psx.com.pk/company/LUCK) |
| HBL | Habib Bank Limited | Commercial Banks | Habib Bank, HBL. [PSX](https://dps.psx.com.pk/company/HBL) |
| SYS | Systems Limited | Technology & Communication | Systems Ltd, Systems Limited. [PSX](https://dps.psx.com.pk/company/SYS/) |

Use the exchange's listed security and sector as the authoritative seed and confirm approved mapping to each provider's identifier. Distinguish ordinary shares from other markets/segments and avoid promoting ambiguous short forms such as “Systems” or “Lucky” to a ticker without supporting context. Sector membership is dated and versioned. The [source registry](DATA_SOURCE_REGISTRY.md#psx-market-data) holds coverage, samples, and intraday verification. [KSE-100 methodology notice](https://www.psx.com.pk/psx/files/?file=255824-1.pdf)

## Preservation and compatibility

- **Legacy USD portfolios.** Preserve owner relationships, portfolio and instrument IDs, holdings, transactions, cash, valuation snapshots, watchlist links, daily observations, and provider provenance. Keep their original currency and valuation behavior. The existing US market remains accessible for those records and historical regression evidence.
- **New Pakistani portfolios.** Propose PKR in the PSX creation flow after scope approval. Give each portfolio one immutable base currency, with trade/cash fees and stored valuation in that currency. Derive currency on the server from the owned portfolio, validate asset eligibility and reject any mismatch. Maintain backward-compatible USD defaults for existing API clients and preserve the current account-level currency preference. Treat USD/PKR as an external indicator for this milestone and keep mixed-currency accounting and valuation outside the slice.
- **M3 and charts.** Use separate provider and market eligibility policies with asset, exchange, currency and entitlement checks. Keep React/Chart.js, exact decimal server-side values, authorized daily OHLCV and KSE-100 caching. Add five-minute support only for individually verified symbols and entitlements. Render Asia/Karachi time and explicit observation time, source and live/delayed/stale or closed status.
- **Existing platform.** Preserve authentication, Google OAuth, session/recovery protections, subscriptions, same-origin API and localhost settings. Keep fixtures visibly labeled. Apply additive SQL only after review, with migration replay and legacy record comparisons on disposable databases.
- **Historical decision.** The AAPL/MSFT/NVDA/TSLA/AVGO US pilot and the Finnhub/Twelve Data recommendations are superseded for the new investment universe. Their evidence stays in the repository. Alpha Vantage can continue serving its existing accepted M3 path. [US provider evidence](evidence/p1-real-provider.json) · [P1 acceptance](p1-real-world-acceptance.md) · [Original local demo](../LOCAL_DEMO_SETUP.md)

## Intelligence and evidence boundaries

| Output | Treatment |
| --- | --- |
| Observed event | Record who, what, where and when using dated publisher and official sources, with publisher assertions, verified corroboration, and conflicting reports identified separately. Keep event time, publication time and detection time. |
| General significance | M6 scores the event using an explicit rubric for source quality, corroboration, event category, magnitude, and available evidence. Preserve score factors, uncertainty, and missing inputs. No access to user portfolios is needed. |
| Possible economic transmission | Document a hypothesis with a plausible mechanism, possible direction, evidence and counterevidence, and timeframe. A contemporaneous movement alone cannot establish causation. During P1 Final these are analytical design examples and evaluation annotations, with any supporting observations attributable and timestamped. |
| User-specific portfolio relevance | Reserved for M7 and later approved milestones. Asset identity and sector affiliation can be normalized in M6. User holdings, impact rankings, forecasts and explanations tied to an individual's risk or portfolio await their approved modules. |

For example, a sourced report of Iran–Israel escalation could prompt examination of dated Brent and gold observations and SBP's USD/PKR series. Energy import costs, exchange-rate exposure or inventory effects for PSO or LUCK are hypotheses, contingent on exposures, timing and corroboration. OGDC can have different exposures from a distributor. Consider commodity supply, domestic policy, inventory and counterevidence before making a general assessment. Measurements can contradict any proposed direction.

## Local financial entity dictionary

Prepare a versioned, rights-cleared registry used for entity resolution and evaluation. Store `entityId, kind, canonicalName, aliases, language, country, exchange/symbol (if relevant), sector, validFrom/validTo, evidenceRef, ambiguityRule` and taxonomy version. These starter terms are curated planning examples. An approved implementation imports validated entries from authorized sources and tracks reviewer edits.

| Kind | Starter entries and resolution |
| --- | --- |
| Issuer and ticker | The five rows above with PSX listing provenance, company variants and contextual evidence. Require exchange membership or an issuer mention for ambiguous ticker matches. |
| Sector and index | Five PSX sectors above, PSX, KSE-100/KSE100 and distinct KSE100PR. Distinguish sector scope from an instrument ticker. |
| Institution | State Bank of Pakistan/SBP, Pakistan Bureau of Statistics/PBS, Oil and Gas Regulatory Authority/OGRA, Securities and Exchange Commission of Pakistan/SECP, IMF. Treat acronyms as contextual matches. |
| Commodity and FX | Brent crude, WTI, gold, LNG/RLNG and USD/PKR. Track commodity/benchmark and unit separately. Resolve “dollar” with context and store FX as PKR per USD for the chosen USD/PKR series. |
| Country and region | Pakistan, Iran, Israel and other countries relevant to vetted corpora. Seed پاکستان, ایران and اسرائیل as Urdu aliases for reviewer validation, then confirm normalization and script-specific boundaries on local examples. |
| Financial vocabulary | Policy rate, CPI, circular debt, petroleum levy, refining margin, EPS, dividend, earnings, guidance, import bill and monetary policy. Classify terms separately from entities and use them for feature extraction, categories and negative examples. |

Start with English financial text about Pakistan and multilingual source metadata. Evaluate code-switching and Urdu separately using authorized samples and language-specific annotation. Abstain when coverage is insufficient. Use Financial PhraseBank and SENTiVENT as research training resources subject to rights and FinBERT as an offline benchmark. A Pakistan-specific labeled holdout remains required. [Evaluation plan](P1_FINAL_IMPLEMENTATION_PLAN.md#datasets-baselines-and-evaluation)

## Decisions to confirm

| Decision | Owner or supervisor action |
| --- | --- |
| Project refinement | Record the team's decision and obtain supervisor confirmation if academic artifacts or approved scope must be updated. Retain the full existing feature inventory. |
| Data permissions | Confirm the demo audience, PSX/vendor entitlement, publisher and source terms, permitted fields, retention, model use and any cost. Demo may use an authorized, dated replay if live access is unavailable. |
| Pakistan evaluation | Approve pilot symbols, KSE-100 convention, release-vintage policy, event/significance taxonomy, language coverage and label effort. Confirm the currency default and legacy compatibility criteria. |
