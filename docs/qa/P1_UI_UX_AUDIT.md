# P1 visual review | Owner worksheet

[Testing guide](P1_OWNER_TESTING_GUIDE.md) · [Issue register](P1_OWNER_ISSUE_REGISTER.md)

Chrome, integrated 57a5952 plus local QA edits. No interface changes. Measurements use CSS pixels at default zoom on the isolated practice site. The figures describe the measured state, not a recommendation or accessibility certification.

## Start with these comparisons

| Review question | Desktop | Mobile | Look for |
|---|---|---|---|
| Is sign-in consistent with the workspace? | [Login 1440](owner-ui/login-1440.png) | [Login 390](owner-ui/login-390.png) | Serif brand heading versus form title, location of the main action |
| Can you read charts and controls together? | [Markets 1440](owner-ui/markets-1440.png) | [Markets 390](owner-ui/markets-390.png) | Card stacking, table scrollers, numeric alignment |
| Do filters feel crowded? | [News 1440](owner-ui/news-1440.png) | [News 390](owner-ui/news-390.png) | Filter height, publication dates, source badges |
| Can you follow evidence without losing context? | [Events 1440](owner-ui/events-feed-1440.png) | [Events 390](owner-ui/events-feed-390.png) | Long titles, type, significance and filters |

Only signed-out or synthetic screens are included. Workspace captures show main content without the account header and sidebar. A tall screenshot shows the entire scrollable section, not what fits above the fold. No private account, market or third-party news captures are included.

## Typography and color

See [styles.css](../../apps/web/src/styles.css), [format.ts](../../apps/web/src/format.ts), [shared controls](../../apps/web/src/ui.tsx), [charts](../../apps/web/src/charts.tsx) and [foundation](../../apps/web/src/foundation/foundation.css).

| Element | Observed size / line height | Weight and implementation |
|---|---|---|
| Body | 16 / 24.8 | 400, Segoe UI, system fallbacks and sans-serif. --font-body is 1rem |
| Page heading | 32 / 40 on desktop, 28 / 35 on mobile | 550, .page-heading h1, --font-page 2rem before overrides, letter spacing −0.055em |
| Section heading | 22 / 29.7 | 600, --font-section 1.375rem |
| Card heading | 18 / 25.2 | 600 base, 650 observed on News, --font-card 1.125rem |
| Field label | 16 / 24.8 inherited | .field > span 600, gap 8 to control |
| Caption, badge | 14 / 18.2 on badges | --font-caption 0.875rem, badge 650 with 0.04em tracking. News explanatory text also 14 / 25.2 |
| Market header / data cells | 14 / 21.7 and 16 / 24.8 | 600 / 400. --font-table 1rem. .numeric uses right alignment and tabular numerals |
| Sign-in brand h1 | 59.04 / 66.72 at 1440, 52.48 / 59.30 at 1280, 36 / 40.68 at 768 | Georgia, Times New Roman, serif, 400. Hidden at 390. Form h2 remained 32 / 41.6, weight 550 |
| Button | 16 / 20.8 | 600, primary white on --forest. Small buttons also use body-size text |

Money uses en-US currency formatting up to two decimals. Quantity uses up to eight. The number of decimals may change across exact quantity, price history and rounded money cells. Inspect fractional values, negatives, percent signs, PKR and USD labels, unavailable text and zero separately. A missing amount must not look like a real zero. Browser-formatted general timestamps and explicitly PKT-labeled publication times may differ.

Calculated against opaque white using relative luminance: body #273832 about 12.37:1, --muted #52675e 6.07:1, --teal #177b69 5.16:1, observed input text #557741 5.12:1, and white on --forest #123e38 11.85:1. Icon color #7c8980 is about 3.65:1. The 3px focus outline #7cb9a8 is about 2.24:1 against white, a visibility concern on pale cards. Check disabled and translucent states separately. These are token comparisons, not a full contrast test.

## Layout measurements

The workspace content has a 1510px maximum width and centers with auto side margins. Sidebar width is 248px on wide pages. The 290px narrow drawer is off canvas until opened. Header height measured 67px. Main panel sizes below are from the first News filter card, not fixed component dimensions.

| Viewport | Main width | Main padding top / sides / bottom | News panel width × height | Header horizontal padding |
|---|---:|---|---|---|
| Desktop 1440 × 900 | 1192 | 36 / 37 / 30 | 1118 × 337 | 37 each |
| Laptop 1280 × 720 | 1032 | 36 / 37 / 30 | 958 × 335 | 37 each |
| Tablet 768 × 1024 | 768 | 25 / 22 / 25 | 724 × 390 | 58 left, 26 right |
| Mobile 390 × 844 | 390 | 25 / 17 / 25 | 356 × 479 | 58 left, 17 right |

Page-heading bottom margin 29px, panel separation 22px, panel radius 12px, panel-heading padding 21/23/17px with 14px gap. The News field was about 200px wide on desktop. Input and select heights measured 49 and 47px. The adjacent secondary button measured 43px. Buttons have 41px minimum height, icon buttons 32px boxes. Modal width is the smaller of 540px and viewport width minus 36px. Standard padding 24px drops to 22px vertically and 18px horizontally on narrow screens. Check the bottom action with the on-screen keyboard open.

## Route coverage and findings

The scan inspected 25 page states at each of the four sizes plus AAPL detail at each size, 104 width checks. No measured document exceeded its viewport width. Table containers can still scroll horizontally. Public auth pages were inspected without filled credentials. The live site was reviewed separately in earlier acceptance, not photographed or included in these practice measurements.

| Location and source | Observed implementation | Owner inspection |
|---|---|---|
| Login, register, forgot and reset in [AuthPages](../../apps/web/src/pages/AuthPages.tsx) | Mobile login extended to 887px on an 844px viewport, registration 1075px. A 32px form title remains even though workspace titles shrink. | Check whether registration and password hints push the primary action too far down. Test invalid fields and a reset missing its link. |
| Dashboard, Modules, Account & security in [App](../../apps/web/src/App.tsx), [directory.css](../../apps/web/src/foundation/directory.css), Settings | Mobile dashboard 1709px, Modules 2772px, Settings 2624px. The drawer consumes much of the 390px width. | Check active navigation and focus return. Compare the disabled USD field with PKR availability. Avoid interpreting later-module tiles as accepted work. |
| USD and PKR lists and details, Watchlists in [pages](../../apps/web/src/pages) | Empty portfolio lists occupy a screen but detail pages stack cards and transaction history. USD detail reached 2346px with example data. | Compare empty whitespace against a populated ledger. Check Add transaction, Cancel, reversal icons, financial digits and long portfolio names. |
| Markets and AAPL detail in Markets, PakistanSources and PsxHistory | Mobile Markets 3224px. Header labels are smaller than amounts. Tables scroll independently. The private chart and fixture asset have distinct labels. | Check 30D, a long date range and a symbol change. Compare the plotted endpoints to the table after rotation. Never expect volume for unsupported indices. |
| Intelligence overview, sentiment, anomalies, trends, runs and evaluation in [intelligence.css](../../apps/web/src/intelligence/intelligence.css), [model-screens.css](../../apps/web/src/intelligence/model-screens.css) | Initial empty overview 844px. Mobile anomaly and trend pages reached 3569px and 3544px. Evaluation 2514px. Synthetic batches sit near genuine benchmark data. | Check horizontal tab discovery, signal tables and confidence labels. Distinguish calendar warnings from observed-date meters. Make sure switching scope removes old results. |
| News, operations and story detail in [news.css](../../apps/web/src/news/news.css), [news-operations.css](../../apps/web/src/news/news-operations.css), GNewsPanel | Mobile feed 2972px. Filters grow to 479px tall. On Genuine the GNews selector and stored feed filters are separate. | Check whether the scope of Filter GNews versus Asset is clear. Compare duplicate disclosures, source links, stale results, loading and simulated failure messages. |
| Event overview, feed and supply detail in [events.css](../../apps/web/src/events/events.css), [event-detail.css](../../apps/web/src/events/event-detail.css) | Feed 3231px and detail 3700px on mobile. Detail is more than four viewport heights. | Follow the timeline and return. Check focus, scroll position, type badges, entity names and whether missing evidence looks different from a zero score. |

### Owner review pass

1. At 100% zoom compare Login, Markets and News side by side. Identify one heading and body size you find comfortable. Record the exact route and viewport for any objection.
2. Repeat at 125% and 200%. At each size try Tab, Shift+Tab, Enter and Escape. Confirm focus visibility, modal dismissal, dropdown labels and the location of validation messages.
3. On phone width use the drawer, scroll a financial table, open one news detail and follow a related event. Check whether you can return without losing context. Try long names in a new practice portfolio only.
4. Observe a refresh, an empty filter result and the sample unavailable source. Check whether previous content and the failure status are distinguishable. Note awkward wrapping, icon-only actions without obvious meaning or excess blank space.
5. Record any concerns in the issue register. Zoom, assistive technologies, actual phone touch behavior, every modal state and private-page responsive variants still require owner review. No design change or verdict is implied.
