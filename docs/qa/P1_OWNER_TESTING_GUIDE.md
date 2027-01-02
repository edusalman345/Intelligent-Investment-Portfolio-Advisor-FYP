# IIPA | Owner testing guide

**Start on [Practice](http://127.0.0.1:55174/register).** Use this site for all writes. Keep [Genuine](http://localhost:5173/login) in a separate browser window for viewing only. The two sites share a design. Check the address before every action. Use the exact hosts shown. A different port can share cookies on the same hostname.

[Blank checklist](P1_OWNER_FEATURE_CHECKLIST.md) · [Issues](P1_OWNER_ISSUE_REGISTER.md) · [Requirements](P1_DOCUMENTATION_TRACEABILITY.md) · [Design audit](P1_UI_UX_AUDIT.md)

## Getting access

1. Use Chrome at 100% zoom. On a small screen press **Open navigation**. Use **Modules** or the direct page links below. A sign-in prompt means you need the account for that site. After login reopen the link if necessary.
2. **New investor** — use AUTH-01 to register your own practice identity. For the second user use a different example.test address, a fresh password and an Incognito window. Never reuse your real password.
3. **Prepared practice accounts** — the local-only file `.tmp/owner-access.txt` in this worktree identifies one investor and one administrator. There is no shared password. Set a private password for each through the reset procedure below. Use the administrator to test collection and training only on Practice. One example synthetic model is already active. The administrator has empty layout examples. Create new uniquely named portfolios.
4. **Genuine site** — use your existing authorized localhost account. Registration on Practice grants no access here. Do not enter financial records, request collection, change settings or switch models here. Some screens require the specifically authorized historical reader, even for administrators. Never post private data or access links in issues.
5. Test in this order: AUTH, PORT, MDAT, NEWS, ML, EVENT. For each case write **Pass**, **Fail**, **Partial** or **Not Tested** beside Owner verdict. Copy your choice into the checklist. If only part can be exercised, name the missing part. A prior test result is not your verdict.

### Private practice reset procedure

1. At [Forgot password](http://127.0.0.1:55174/forgot-password) enter the practice address. Click **Send reset instructions** once. Wait for the inbox message.
2. On this computer open File Explorer and paste `the mail folder path listed in .tmp/owner-access.txt` in the address bar. Sort by **Date modified** newest first. Open the newest matching JSON in Notepad. Confirm the **to** field. Ignore old test messages.
3. Copy only the **resetUrl** value between its quotes into the same private browser window. It must begin with `http://127.0.0.1:55174/reset-password`. Never share, photograph, log or save the link in your notes. It expires after 15 minutes. Clear the clipboard after use.
4. Choose a new 12–128 character password. Click **Reset password**, wait for confirmation, click **Back to sign in**, then sign in. Request a fresh link if you waited too long. This is local mail, not a public inbox.

### Start over safely

Use another practice identity or a new name such as Review USD 02. To undo a financial exercise, reverse entries in reverse chronological order, beginning with the newest. Retain the audit trail. For a watchlist remove only the entries you added. For training restore the previous practice batch. To start completely clean, use a fresh disposable database in a later setup session. Do not truncate, drop, reseed or delete any existing database. No deletion is necessary for this guide. If a link stops responding, check the port and stop testing rather than switching writes to Genuine.

## Worked ledger and price checks

Use **Practice → Portfolios → Review USD 01 → Add transaction** for every row. Choose **Transaction type**, fill the indicated **Amount (USD)** or **Asset**, **Quantity**, **Price per unit (USD)** and **Fees (USD)**. Leave the time at the default and enter in order. Click **Record transaction** once and wait for the dialog to close. For the dividend leave the optional asset blank. Type amounts without commas. For example, enter 5000 for the deposit. All numbers are hypothetical exercises.

| Step | Entry | Recorded cash | Units | Remaining cost |
|---|---|---:|---:|---:|
| 1 | Deposit 5,000 | 5,000 | 0 | 0 |
| 2 | Buy AAPL 10 × 150, fee 5 | 5,000 | 10 | 1,505 |
| 3 | Buy AAPL 10 × 170, fee 5 | 5,000 | 20 | 3,210 |
| 4 | Sell AAPL 4 × 190, fee 2 | 5,000 | 16 | 2,568 |
| 5 | Dividend 50 | 5,050 | 16 | 2,568 |
| 6 | Fee 20 | 5,030 | 16 | 2,568 |
| 7 | Withdrawal 100 | 4,930 | 16 | 2,568 |

**Why cash stays unchanged on trades.** The ledger tracks trade funding separately. Cost is (1,505 + 1,705) ÷ 20 = 160.50 per unit. Selling four releases 642 of cost. Sale proceeds after fee would be 758, but they are not a recorded deposit. Do not enter the trade fee again as a cash fee. The example is a test of the documented convention, not investment advice.

The seeded AAPL observation was $180.98. At that quote, 16 × 180.98 = **$2,895.68**. Adding $4,930 gives **$7,825.68**. Open gain by hand is 2,895.68 − 2,568 = **$327.68** or **12.76%**. Check any changed quote before comparing. To test closing the position, sell exactly 16 with fee zero after recording these results. Expect no open units. Reverse that sale before continuing.

**PKR exercise.** In the practice PKR portfolio deposit 1,000. Buy 10 OGDC at 200 with a 10 fee. Cost is PKR 2,010 or 201 per unit. Practice has no PSX quote entitlement. Look for partial or unavailable value, never an invented quote. On Genuine open [Markets](http://localhost:5173/markets) and read the delayed eligible OGDC price P, timestamp and status. On paper use value 10P, total 1,000 + 10P, gain 10P − 2,010 and percentage 100 × gain ÷ 2,010. At a hypothetical 220 these would be 2,200, 3,200, 190 and 9.45%. Do not copy this hypothetical price into the live site. A stale or unavailable quote cannot validate current profit.

## Worked intelligence checks

- **News scope.** Genuine news has a stored public feed and a temporary GNews panel. A previous completed search yielded 36 stories, six OGDC mentions, two PSO and none verified for the other three. One title had no recognized classifier terms. None combined a supported trigger with an assertion. Do not expect the same counts on another day. Do not equate an issuer mention with an event.
- **Categories.** Compare a declared dividend with Dividends, reported profit with Earnings and financial results, board appointment with Corporate announcements, policy rate with Monetary policy, GDP with Economic developments, crude prices with Commodity and sector developments, and regulatory clearance with Regulatory developments. A community gathering with no financial action should remain Unknown. A declared dividend after profit growth prioritizes the action. These are examples to recognize, not text to submit. Use the archived labels as recorded. Mark examples you cannot find as untested.
- **Activity.** For a previous observed sample of 2, 1, 1, 1, 2, 3, 2, 3 stories, the first seven have median 2 and median absolute deviation 1. Score = (3 − 2) ÷ max(1, 1.4826 × 1) = 0.67. A magnitude of at least 3 flags. With seven ones followed by four the score would be 3. Earlier four total 5 and recent four total 10 mean +100%, increasing. Reversing the totals gives −50%, decreasing. Equal totals are stable, as are changes below 15% in magnitude. Eight observed dates are not necessarily consecutive. The separate calendar measure needs 15 verified complete dates. Missing dates are unknown.
- **Evaluation.** Count NB used 1,558 training, 229 validation and 472 test items. In negative, neutral, positive order, the actual-by-predicted matrix rows are (31,10,22), (0,284,16), (2,25,82). Correct = 397 ÷ 472 = 84.11%. Negative precision is 31 ÷ 33 and recall 31 ÷ 63. Across classes macro precision is 83.77%, recall 73.03% and F1 75.99%. Majority accuracy is 63.56%. TF-IDF logistic scored 89.41% test accuracy but lower validation F1, 80.11% versus 81.56%. Validation determined selection. Historical forest alerts were 8 versus 36 baseline flags in 263 held-out windows, not accuracy.

## M1 · Account and access

### AUTH-01 - User registration and login

**PRD** — Allow a new investor to create an account and an existing user to authenticate using supported credentials.

**Start** — [Practice /register](http://127.0.0.1:55174/register) · New visitor. Create a unique identity and log in again.

1. Enter Review Investor, a new address such as review01@example.test, and a private 12–128 character password.
2. Click Create account. Note that the workspace opens. Choose Sign out.
3. Use /login, Email address, Password and Sign in. Compare the name in Account & security.

**Expected and check** — Registration validates required fields and uniqueness; login verifies credentials; successful authentication creates a server-recognized session; invalid credentials never reveal which field was wrong.

**Negative check and defect** — Try the same registration again, then a wrong password. A second account or access on a wrong password is a defect.

**Limit** — Google is disabled on practice. On the genuine login page, Continue with Google should reach Google. Complete only with your authorized account if desired. A redirect alone does not prove login.

**Owner verdict** ____________________  **Issue ID** __________

### AUTH-02 - Password management

**PRD** — Allow users to change a known password and recover access through a reset workflow.

**Start** — [Practice /settings](http://127.0.0.1:55174/settings) · Practice investor signed in. Replace a known password and recover a forgotten one.

1. Open Account & security. Enter Current password, New password and Confirm new password. Click Update password.
2. Sign out if necessary. Check that the old password fails and the new one works. Sign out again.
3. Use Forgot password? and Send reset instructions. Follow the private reset procedure above. Click Reset password, then Back to sign in. Verify the replacement works.

**Expected and check** — Passwords are never stored in plaintext; change/reset invalidates relevant old sessions; reset tokens are single-use and expire.

**Negative check and defect** — Mismatch the confirmation. Attempt the same reset link twice or after 15 minutes. Any successful reuse or late reset is a defect.

**Limit** — Local delivery only. A generic success message for an unknown email protects account privacy.

**Owner verdict** ____________________  **Issue ID** __________

### AUTH-03 - Role-based access

**PRD** — Restrict protected operations according to a user role.

**Start** — [Practice /news/operations](http://127.0.0.1:55174/news/operations) · Practice investor, then practice administrator. Restrict administrative operations to the correct user.

1. As investor open the page directly and then /intelligence/runs. Look for Operator access required.
2. Sign out. Enter as practice administrator. Open the same two URLs. Find Request collection and Train synthetic models.
3. Try the first investor’s saved portfolio detail URL under the other account. Check that the name and transactions are hidden.

**Expected and check** — All authorization checks occur on the backend, not only in the UI. Investor access is limited to their own data.

**Negative check and defect** — A hidden menu alone is insufficient. Seeing another owner’s holdings or a working investor training button is a defect.

**Limit** — Use two separate Chrome profiles or sign out between roles. Accounts do not inherit the owner’s PSX access.

**Owner verdict** ____________________  **Issue ID** __________

### AUTH-04 - User profile management

**PRD** — Let authenticated users view and update profile information and financial-monitoring preferences that are not part of portfolio holdings.

**Start** — [Practice /settings](http://127.0.0.1:55174/settings) · Signed-in practice investor. Save profile information and check what preferences are editable.

1. Choose Account & security. Set Display name to Review One and Timezone to Asia/Karachi.
2. Note whether Email address and Base currency can be edited. Click Save profile.
3. Reload. Check both saved values and the profile success message.

**Expected and check** — Updates validate field formats and preserve audit timestamps; sensitive auth fields are handled by auth-specific workflows.

**Negative check and defect** — Try a blank name and Mars/Atlantis. A saved invalid timezone, lost edits or unexpected currency conversion is a defect.

**Limit** — Account preferences do not convert a USD ledger into PKR. Record any required preference that the form lacks.

**Owner verdict** ____________________  **Issue ID** __________

### AUTH-05 - Session management

**PRD** — Track active authenticated sessions and permit logout/revocation.

**Start** — [Practice /settings](http://127.0.0.1:55174/settings) · Practice investor in two browser profiles. Review, revoke and end sessions.

1. Sign into the same practice account in a second Chrome profile. Open Account & security in the first.
2. Under sessions select Revoke on the current session, then Revoke session. Reopen /portfolios.
3. Check for a sign-in redirect. In the second profile choose Sign out and use Back, then reload.

**Expected and check** — Sessions expire, can be revoked, and are rejected after password reset or account disablement.

**Negative check and defect** — Access to fresh protected data after revocation or logout is a defect. For expiry leave a separate session until its displayed expiry and refresh.

**Limit** — Browser tabs in the same profile share a session. Do not claim expiry was tested merely by signing out.

**Owner verdict** ____________________  **Issue ID** __________

## M2 · Portfolios

### PORT-01 - Portfolio creation

**PRD** — Create one or more named portfolios owned by the authenticated user.

**Start** — [Practice /portfolios](http://127.0.0.1:55174/portfolios) · Practice investor. Create separate named USD and PKR portfolios.

1. Choose New portfolio. Enter Review USD and optional description Practice only. Click Create portfolio.
2. On its detail page choose Edit, rename it Review USD 01, then Save changes. Copy its local URL privately.
3. Return to Portfolios, choose PSX portfolios (PKR), then New portfolio. Create Review PKR 01. Reopen each list and compare currencies.

**Expected and check** — A portfolio has an owner, name, base currency, timestamps, and status; names are unique per user when active.

**Negative check and defect** — Repeat an active name under the same owner and currency or submit spaces. Duplicate active records or a missing saved name are defects.

**Limit** — List routes differ. Archive is not a reset. Leave these two portfolios active.

**Owner verdict** ____________________  **Issue ID** __________

### PORT-02 - Holdings management

**PRD** — Maintain current asset quantities and cost information for each portfolio.

**Start** — [Practice /portfolios](http://127.0.0.1:55174/portfolios) · Practice investor with Review USD 01. Derive holdings from transactions and keep weighted acquisition cost.

1. Open Review USD 01. Follow rows 1–3 of the ledger example below using Add transaction.
2. Read Holdings after each buy. Check quantity 10 then 20, with average costs 150.50 then 160.50.
3. After PORT-03 row 4 reload. Check 16 units and average cost 160.50. Multiply to recover 2,568.00 open cost.

**Expected and check** — Holdings reflect transaction-derived or validated current state; quantity and cost basis cannot be silently corrupted by invalid transactions.

**Negative check and defect** — Try buying −1 unit or zero. A negative holding, extra row after rejection or changed average after a proportional sale is a defect.

**Limit** — Holdings are derived. There is no separate quantity edit. Do not enter the example twice.

**Owner verdict** ____________________  **Issue ID** __________

### PORT-03 - Transaction management

**PRD** — Record purchases, sales, dividends/fees or other supported transaction types required to explain portfolio state.

**Start** — [Practice /portfolios](http://127.0.0.1:55174/portfolios) · Practice investor after PORT-02 buys. Post dated trades and cash entries and reverse an error.

1. Open the same detail page. Use Add transaction for rows 4–7. Inspect Transaction history after every Record transaction.
2. Compare quantities, fees and recorded cash with the table. Refresh to confirm persistence.
3. Add one extra Fee of 1. On that row use Reverse fee transaction, enter reason Practice correction and click Reverse transaction. Cash should return to 4,930.

**Expected and check** — Transactions are immutable financial records after posting; corrections are represented by controlled edit/reversal behavior; all values are validated.

**Negative check and defect** — Try selling 17 when 16 remain and withdrawing 5,000. Acceptance, a second reversal or erasing the original row is a defect.

**Limit** — Transactions use explicit cash entries. A trade is externally funded. A sale fee is recorded separately from remaining cost.

**Owner verdict** ____________________  **Issue ID** __________

### PORT-04 - Portfolio valuation

**PRD** — Calculate current and historical portfolio value using latest valid market prices.

**Start** — [Practice /portfolios](http://127.0.0.1:55174/portfolios) · Practice investor after ledger example, authorized owner for read-only comparison. Combine quoted holdings with explicit cash and flag missing values.

1. Open Review USD 01. Compare Holdings market value, Cash balance and Total portfolio value with the worked formula. Read the quote source and date.
2. Inspect Valuation snapshots if present. Compare a prior entry with its transaction date. Then open Review PKR 01 and enter the separate practice example below.
3. For genuine prices use the Markets link in MDAT-02. Compare with an existing authorized holding only if available. Check Unrealized profit/loss and percentage against the same eligible quote.

**Expected and check** — Valuation stores timestamp, price provenance, total market value and unavailable-price indicators; stale data is visibly marked.

**Negative check and defect** — A missing or stale price represented as current, automatic cost substitution, or mixing USD and PKR is a defect.

**Limit** — USD does not show the PKR profit card. Practice PKR is deliberately unpriced. An empty genuine portfolio cannot verify live portfolio P/L. Mark that part untested.

**Owner verdict** ____________________  **Issue ID** __________

### PORT-05 - Watchlist management

**PRD** — Allow users to follow assets without owning them.

**Start** — [Practice /watchlists](http://127.0.0.1:55174/watchlists) · Practice investor and another practice user. Follow instruments without buying them.

1. Click New watchlist. Enter Watchlist name Review USD, click Create watchlist, Add an asset, Find an asset, type AAPL and click Add.
2. Enter Review PSX under PSX list name. Click Create PSX list. Choose OGDC under PSX instrument and click Add to PSX list. Repeat for KSE100 if offered.
3. Reload. Check each list and the other user’s isolation. Use Remove OGDC from PSX list and Remove AAPL from Review USD. Refresh again.

**Expected and check** — Users can add/remove assets, view current market context, and use watchlist membership as an input to relevance/alerts.

**Negative check and defect** — Attempt the same symbol twice. A duplicate entry, cross-account visibility or a holding created by a watchlist action is a defect.

**Limit** — Practice membership persists independently of quotes. Unavailable restricted prices are expected.

**Owner verdict** ____________________  **Issue ID** __________

## M3 · Markets

### MDAT-01 - Market data collection

**PRD** — Ingest supported market and selected economic data from approved data sources through provider adapters.

**Start** — [Practice /markets](http://127.0.0.1:55174/markets) · Practice administrator. Collect and normalize supported market observations.

1. Find Asset to refresh. Choose AAPL. Record the latest run and the displayed source.
2. Click Refresh data once. Wait for completion. Open Explore AAPL and inspect Price observations and the demo label.
3. Repeat once. Compare the dates and any economic observations shown. Return as investor and check the administrative action is unavailable.

**Expected and check** — Raw provider responses are normalized into internal asset/time-series models with source and ingestion timestamps.

**Negative check and defect** — Repeated dates for the same source, an investor write or calling a demo quote live is a defect.

**Limit** — Practice ingestion is synthetic. Production-scale scheduling and live macro releases cannot be established from this button.

**Owner verdict** ____________________  **Issue ID** __________

### MDAT-02 - Current price updates

**PRD** — Refresh latest available price information for supported assets.

**Start** — [Genuine /markets](http://localhost:5173/markets) · Authorized owner on genuine site. Read the latest eligible delayed price and its age.

1. Find the Pakistan delayed data section and click Refresh delayed data once. Note the retrieved PKT time.
2. Read OGDC, PSO, LUCK, HBL and SYS. Match the instrument before noting price, as-of time, collection time and status. Check both indices separately.
3. Compare a row’s source time with the clock and the portfolio calculation. Reload without repeatedly polling.

**Expected and check** — Quote records contain source, as-of time, currency and freshness status; downstream consumers do not treat stale data as live.

**Negative check and defect** — A quote older than 24 hours or retained after failure must not appear fresh. A delayed price labeled real-time or a stale quote treated as eligible is a defect.

**Limit** — Closed markets and outages can yield stale or unavailable rows. Do not open restricted announcements.

**Owner verdict** ____________________  **Issue ID** __________

### MDAT-03 - Historical market data

**PRD** — Store OHLC/time-series values needed for charts, trends, risk and forecasting.

**Start** — [Genuine /markets](http://localhost:5173/markets) · Authorized owner on genuine site. Retrieve a selected historical series and constrain it by date.

1. Under Historical instrument choose OGDC. Set Historical from to 2026-12-01 and Historical to to 2026-12-15. Click Apply range.
2. Compare at least two plotted closes with the Trading date and Close rows for the same dates. Confirm the date limits and no duplicated dates.
3. Use All dates. Repeat for PSO, LUCK, HBL, SYS, KSE100 and KSEALL. Check PKR for shares and points for indices.

**Expected and check** — Bars are unique by asset/interval/time/source and can be queried by date range.

**Negative check and defect** — Reverse the dates. A submitted invalid range, a symbol switch retaining the prior series or a chart disagreeing with its table is a defect.

**Limit** — The archive is limited to authorized records. A temporary error may need Retry or Reload archive. Full OHLC is not available for every series.

**Owner verdict** ____________________  **Issue ID** __________

### MDAT-04 - Trading volume

**PRD** — Capture available trading-volume values alongside price series.

**Start** — [Genuine /markets](http://localhost:5173/markets) · Authorized owner after MDAT-03. Read reported trading volume with the correct unit.

1. Choose a dated OGDC row and note Reported volume. Compare the volume chart for the same session.
2. Repeat for the other four equities. When Daily bars from (PKT) is available, compare only matching dates and instruments.
3. Switch to KSE100 and KSEALL. Confirm unavailable volume stays explicitly unavailable.

**Expected and check** — Volume uses consistent units from the source and null is distinguished from zero.

**Negative check and defect** — Missing volume shown as zero or index volume labeled as verified shares is a defect.

**Limit** — A current partial session cannot be reconciled to a different completed session. Do not export archive observations.

**Owner verdict** ____________________  **Issue ID** __________

### MDAT-05 - Data validation

**PRD** — Detect duplicates, impossible values, missing fields and stale records before analytical use.

**Start** — [Practice /markets](http://127.0.0.1:55174/markets) · Practice administrator and authorized reader. Keep invalid, stale or repeated observations out of normal analysis.

1. On practice search MSFT using Search assets and Search. Open the result and select 30D. Check Price observations for dates and source.
2. Refresh MSFT twice through Asset to refresh. Count one row per source and date. Search ZZNOASSET and verify a clear empty result.
3. On genuine Markets compare the stale and unavailable labels against MDAT-02. Check any visible daily bar has low ≤ close ≤ high.

**Expected and check** — Validation outcome is recorded; invalid records are quarantined or excluded from model input rather than silently accepted.

**Negative check and defect** — A duplicate observation, silently reused quote for an unknown symbol or impossible OHLC displayed as valid is a defect.

**Limit** — Do not inject invalid records or disrupt a provider. Internal rejection paths need automated evidence.

**Owner verdict** ____________________  **Issue ID** __________
## M4 · Intelligence

### ML-01 - Sentiment analysis

**PRD** — Estimate sentiment for supported financial text and store a score/label with model provenance.

**Start** — [Genuine /intelligence/sentiment](http://localhost:5173/intelligence/sentiment) · Authorized reader, plus practice investor. Inspect headline sentiment and its source, model and score.

1. Open Headline sentiment on the genuine site. Pick an issuer-linked item. Note its label, confidence if available, model and title. Open its supporting news and compare the title.
2. On genuine /news expand View … delayed headlines under GNews. Inspect the fpb-v1 result and publisher. A company mention in the description does not necessarily appear in the title.
3. On practice choose Asset PSO, From date 2099-12-31, then Clear filters. Inspect the dividend item and its news link.

**Expected and check** — Every output records the source text/article, model version, timestamp and confidence/score.

**Negative check and defect** — An empty future range should say no signals match. A different source title, labeling an abstention neutral or displaying a demo prediction as genuine is a defect.

**Limit** — The classifier analyzes headlines. One earlier title had no recognized tokens. Scores are model confidence, not expected returns.

**Owner verdict** ____________________  **Issue ID** __________

### ML-02 - Market/news anomaly detection

**PRD** — Detect unusual movements in market activity or news activity relative to a historical baseline.

**Start** — [Genuine /intelligence/anomalies](http://localhost:5173/intelligence/anomalies) · Authorized administrator with historical access. Compare the latest eligible count or market observation with its earlier baseline.

1. Select OGDC in Activity instrument. Read the as-of date and historical flag. Repeat with PSO, HBL, LUCK and SYS.
2. Under News activity choose All in News activity scope. Read the last eight dates and counts, median and score. Use the independent example below.
3. Select PSO. With fewer than eight dated observations expect insufficient history. On practice open PSO trading volume check and PSO news activity check and inspect Baseline window and Observed value.

**Expected and check** — An anomaly is a signal with magnitude, baseline window, model version and evidence; it is not automatically an investment recommendation.

**Negative check and defect** — A missing day treated as zero, a result retained from the previous issuer or a market flag described as caused by news is a defect.

**Limit** — Insufficient complete-calendar coverage is distinct from observed-date analysis. The data changes. A normal result is valid.

**Owner verdict** ____________________  **Issue ID** __________

### ML-03 - Activity trend detection

**PRD** — Identify increases/decreases or persistent activity patterns in price/volume/news features.

**Start** — [Genuine /intelligence/trends](http://localhost:5173/intelligence/trends) · Authorized reader and practice investor. Explain the direction, size and observation window of an activity change.

1. Select an eligible Activity instrument. Read the historical direction, period and features. Change instrument and confirm the title follows.
2. Select All under News activity scope. Add the first four chart counts, then the last four. Compare the percentage and direction with the worked example.
3. On practice open PSO trading volume trend and View activity data table. Compare two plotted values with the table. On genuine data switch to SYS.

**Expected and check** — Trend outputs include lookback window, measured features and direction/strength.

**Negative check and defect** — With too few dates, a direction should be withheld. A reversed time axis, stale company result or wrong sign is a defect.

**Limit** — Observed dates may be irregular. This measures counts conditional on publication, not total activity per calendar day or a forecast.

**Owner verdict** ____________________  **Issue ID** __________

### ML-04 - Model training

**PRD** — Train or fit selected models on prepared datasets using versioned configurations.

**Start** — [Practice /intelligence/runs](http://127.0.0.1:55174/intelligence/runs) · Practice administrator only. Produce reviewable, versioned training runs without changing the genuine model.

1. Confirm Synthetic data. Note the existing example batch. Choose Train synthetic models. Wait for Training finished. Review the batch in Model evaluation.
2. Repeat once. Open Model evaluation, select the new batch in Evaluation and a different batch under Compare with. Review metrics first.
3. Click Review and activate synthetic run. Check Active synthetic batch after reload. Re-select the original reviewed batch and activate it if you want the original example restored.

**Expected and check** — Training produces a reproducible model version, feature definition, dataset reference and run status.

**Negative check and defect** — An investor must see Operator access required. Automatic activation of a failed run, missing prior batch or losing active status after refresh is a defect.

**Limit** — Never train, activate or roll back on localhost:5173 during this review. Real training evidence comes from the prior handoff.

**Owner verdict** ____________________  **Issue ID** __________

### ML-05 - Model evaluation

**PRD** — Evaluate models using task-appropriate metrics before marking a version usable for inference.

**Start** — [Practice /intelligence/evaluation](http://127.0.0.1:55174/intelligence/evaluation) · Practice administrator and authorized administrator for real reports. Check evaluation metrics and how a candidate is selected.

1. Locate Financial sentiment benchmark. Read Count NB, Majority and TF-IDF logistic. Compare test accuracy with the matrix below.
2. Select two practice batches using Evaluation and Compare with. Inspect Model evaluation metrics and Macro-F1. Confirm both batch identities.
3. On genuine /intelligence/evaluation select each Activity instrument and compare its partitions with the historical report. Check date order.

**Expected and check** — Evaluation metrics and validation period are stored; models that fail minimum project criteria are not promoted as active.

**Negative check and defect** — A test metric substituted for validation selection, overlapping date ranges, or a percentage called anomaly accuracy without labels is a defect.

**Limit** — The frozen benchmark is separate from the practice batches and from Pakistan-specific accuracy. No scored local human labels are assumed.

**Owner verdict** ____________________  **Issue ID** __________

## M5 · News

### NEWS-01 - News source integration

**PRD** — Connect configured supported news sources through source-specific adapters.

**Start** — [Genuine /news](http://localhost:5173/news) · Authorized reader. Identify each configured source and distinguish collection from discovery.

1. Open Source. Inspect World Bank, GOV.UK, BIS and Pakistani references where listed. Pick a source, open a story and match its attribution.
2. Expand the GNews headline list. Select OGDC under Filter GNews. Compare the count and company mentions. Repeat for PSO, LUCK, HBL and SYS.
3. Open /news/operations as administrator and inspect source status without requesting a genuine run. Look for the SYS discovery list if available.

**Expected and check** — Each source has a stable identifier, retrieval status, supported metadata fields and provenance.

**Negative check and defect** — A sports headline assigned to a bank on a bare acronym or a discovered link counted as a collected article is suspect. Zero matches alone is not a failure.

**Limit** — GNews is a separate temporary panel. No permission for restricted PSX announcements. Do not share article content.

**Owner verdict** ____________________  **Issue ID** __________

### NEWS-02 - News collection

**PRD** — Retrieve new articles/headlines on a schedule or request and persist normalized records.

**Start** — [Practice /news/operations](http://127.0.0.1:55174/news/operations) · Practice administrator. Collect records, distinguish runs from stories, and preserve older stories during failure.

1. Note the top Collection runs entry. Select Sample Market Desk under News source and click Request collection. Wait for Collection completed.
2. Reload. Expect a new run with source and counts. Repeat and check that existing stories are not duplicated in /news.
3. Select Sample Company Bulletin and Request collection. Look for Source unavailable. Return to /news and confirm earlier items still open. Retry Sample Market Desk.

**Expected and check** — Collection is idempotent where possible and records source publication time and ingestion time.

**Negative check and defect** — A failed run reported as successful, repeated stories or lost older stories is a defect. Allow for background runs when counting.

**Limit** — Practice failures are deliberate. Existing public polling is every 15 minutes. GNews runs every four hours and has a separate daily budget. Leave Collect GNews alone on the genuine site.

**Owner verdict** ____________________  **Issue ID** __________

### NEWS-03 - News categorization

**PRD** — Assign category/topic labels useful to search and event processing.

**Start** — [Practice /news](http://127.0.0.1:55174/news) · Practice investor, then authorized reader. Classify stories under understandable financial topics and abstain when evidence is weak.

1. On practice select Category Energy and Source Sample Economy Wire. Set Asset PSO, Date field Published, and both dates to 2026-12-12.
2. Find Energy import-cost scenarios in a sample sector briefing. Open it, note its category, return and Clear filters.
3. On genuine /news inspect each available category using the reference examples below. Open a story and reload. Compare the label and method with the list.

**Expected and check** — Category labels are stored with method/model metadata when machine-generated.

**Negative check and defect** — Change both practice dates to 2026-12-13. The sample should disappear. An unrelated label, changed category after reload or forced class for an ambiguous item is a defect.

**Limit** — Only populated categories may be listed. Archived v1 labels remain. New classifications use v2. No manual article-entry form exists.

**Owner verdict** ____________________  **Issue ID** __________

### NEWS-04 - Duplicate removal

**PRD** — Identify exact and near-duplicate stories to reduce repeated alerts and analysis.

**Start** — [Practice /news/energy-import-cost-scenarios](http://127.0.0.1:55174/news/energy-import-cost-scenarios) · Practice investor after NEWS-02. Keep a single canonical story with access to its source reports.

1. Open the detail link. Under Source reports locate Sample energy briefing revisits import-cost scenarios.
2. Use Back to news and Clear filters. Find the canonical Energy import-cost story. Expand 1 duplicate report using Enter or click.
3. Repeat NEWS-02, reload and count canonical cards again. Compare the PSO dividend and supply stories separately.

**Expected and check** — Canonical article relation is stored; duplicates remain traceable to original sources if needed for evidence.

**Negative check and defect** — Two top-level copies after replay or a different development swallowed by the duplicate group is a defect.

**Limit** — External IDs and exact URL constraints are backend checks. GNews suppression does not create durable duplicate records.

**Owner verdict** ____________________  **Issue ID** __________

### NEWS-05 - News metadata management

**PRD** — Store title, source, URL/reference, timestamps, entities, asset links and processing status.

**Start** — [Practice /news/energy-import-cost-scenarios](http://127.0.0.1:55174/news/energy-import-cost-scenarios) · Practice investor, then authorized reader. Trace source, article metadata, company and publication evidence.

1. Open Publication metadata, Related PSX assets and Source reports. Note source, category, dates, status and linked assets.
2. In genuine /news select Asset HBL. Open a financial results reference and compare company, sector where shown, source and original URL.
3. Repeat using a reference without a publication time. Distinguish the source document date from collection and publication.

**Expected and check** — Metadata is normalized and queryable; source attribution remains visible in downstream insights.

**Negative check and defect** — A guessed timestamp, broken internal link or HBL mapped to another firm is a defect. A publisher website outage is external.

**Limit** — Some processing fields are stored internally. Publication time can be unknown. Temporary headlines carry less metadata.

**Owner verdict** ____________________  **Issue ID** __________

## M6 · Events

### EVENT-01 - Event identification

**PRD** — Detect whether incoming content contains a distinct financial/company/economic event.

**Start** — [Practice /events](http://127.0.0.1:55174/events) · Practice investor. Identify a supported development and find its evidence.

1. Open Events feed. Search events for supply. Click Supply - PSO approves supply agreement.
2. Open Supporting evidence. Find supply agreement and follow PSO approves supply agreement to the underlying story.
3. Return and search for Sample research note. Compare the absence of a confirmed event with the affirmative supply example.

**Expected and check** — Detected events preserve supporting article/source links and detection confidence.

**Negative check and defect** — An unsupported opinion shown as confirmed, a broken evidence link or a new duplicate card after replay is a defect.

**Limit** — A headline can contain multiple developments. A provider hit or sentiment score alone does not establish one.

**Owner verdict** ____________________  **Issue ID** __________

### EVENT-02 - Event classification

**PRD** — Assign an event category/taxonomy used by relevance and alert logic.

**Start** — [Practice /events/feed](http://127.0.0.1:55174/events/feed) · Practice investor. Assign financial types and filter accurately.

1. Set Event type to Sector development. Set Company to Pakistan State Oil Company Limited. Choose PSO under Asset and Moderate under Significance.
2. Set both dates to 2026-12-14. Open the supply event. Classification should include Company development and Sector development.
3. Clear filters. Compare the dividend and results events. On genuine /events/feed inspect a monetary policy and a company reference.

**Expected and check** — Classification records label, confidence and method/model version; low-confidence cases remain visible.

**Negative check and defect** — Set From date 2026-12-20 and To date 2026-12-14. Expect a date warning. A contradictory filter returning the wrong event is a defect.

**Limit** — Several classifications may legitimately apply. Practice and genuine taxonomies differ.

**Owner verdict** ____________________  **Issue ID** __________

### EVENT-03 - Entity identification

**PRD** — Extract companies/assets/organizations/economic entities relevant to the event.

**Start** — [Practice /events/pso-supply-supply](http://127.0.0.1:55174/events/pso-supply-supply) · Practice investor. Resolve a company and trace its identifier without guessing.

1. Inspect Identified entities for Pakistan State Oil Company Limited and compare PSO with its supporting story.
2. Choose Back to events feed. Set Company to Pakistan State Oil and Asset to HBL. Expect no match. Change Asset to PSO.
3. Clear filters. Open a monetary policy event and look for State Bank of Pakistan. Check that an institution is not automatically an equity.

**Expected and check** — Entity links use normalized internal asset/entity identifiers where possible.

**Negative check and defect** — A wrong ticker, incompatible company filter or unsupported assignment from an ambiguous word is a defect.

**Limit** — Only supported entities can be resolved. Unknown entities should remain distinguishable.

**Owner verdict** ____________________  **Issue ID** __________

### EVENT-04 - Event significance

**PRD** — Estimate a normalized significance score using available evidence and configured signals.

**Start** — [Practice /events/pso-supply-supply](http://127.0.0.1:55174/events/pso-supply-supply) · Practice investor. Explain an event priority score from displayed evidence.

1. Open Event significance. Inspect Source quality, Corroboration, Event category, Magnitude and Available evidence.
2. The sample supply agreement earns 25 points for category and 15 for a resolved entity. Compare the sum with 40% and Moderate.
3. Check Evidence unavailable for absent inputs. On the genuine site inspect a company event for any explicit sentiment contribution.

**Expected and check** — Score factors are stored/explainable; significance is separate from user-specific relevance.

**Negative check and defect** — A score inconsistent with its factors, fabricated market movement or a claim that 40% predicts a price change is a defect.

**Limit** — This is editorial priority. A missing factor need not contribute points. Genuine rules may differ.

**Owner verdict** ____________________  **Issue ID** __________

### EVENT-05 - Related event detection

**PRD** — Link events that refer to the same continuing development or causal/temporal chain.

**Start** — [Practice /events/pso-supply-supply](http://127.0.0.1:55174/events/pso-supply-supply) · Practice investor. Navigate an evidence-backed relationship and return to the original source.

1. Under Related events timeline choose Dividend - PSO announces a dividend and reports rising profit.
2. Check the new heading and look for Same development linking the results in that report. Compare the headline, issuer and date.
3. Follow the supply link back. Open Supporting evidence. On genuine /events/feed look for linked policy reports if available.

**Expected and check** — Relationships include type and confidence and are queryable for timelines.

**Negative check and defect** — A self-link, a link leading to an unrelated company or a shared issuer described as proof of causation is a defect.

**Limit** — Shared entity is a weaker relation than Same development. An empty timeline is valid without supporting evidence.

**Owner verdict** ____________________  **Issue ID** __________
