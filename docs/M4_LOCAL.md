# M4 private localhost operation

Use the existing public-news mode and reviewed archive reader. No new packages.
The development server classifies deduplicated public titles after startup,
15-minute and manual collection with the validated IIPA_SENTIMENT_MODEL
artifact. Keep fpb-v1 fixed. A changed classifier requires a new version.
A null score is an abstention. On schema 017 the authenticated read runs
inference on demand without storing scores. Migration 018 adds title digest,
article, timestamp, model, score and label storage, plus local run and
activation references. It neither modifies the archive nor stores its rows.

Before applying 018 to the existing application database obtain owner
approval, confirm the target and prior checksums, verify a private backup,
then use the existing migrator twice. The application needs SELECT and
INSERT only on the three new tables. Retain existing account and reader
restrictions. To roll back, restore forest-only analysis first, unset
IIPA_VOLUME_MODELS and restart the previous application. Leave additive
tables in place. Use reviewed backup recovery for corruption only.

## Evidence

Only enable IIPA_VOLUME_MODELS with permission to fit and retain local
derived parameters, in an absolute access-restricted directory outside
the repository. The approved administrator can train in Runs, review
in Evaluation, activate, switch to an earlier eligible run or restore
forest-only analysis. The active run appears on Anomalies. The API checks
the current archive fingerprint and artifact digest on review. Keep
unregistered artifacts private if a database insert fails after writing.
The latest 30 review slots include the active run.

The additional log-volume fit uses 2026 KSE100 session dates, positive
eligible equity volume, chronological 60/20/20 splits and a training-only
median and scaled MAD. The comparator uses training mean and standard
deviation. Both flag absolute scores at least three. Fit seconds exclude
retrieval. No index volume, price forecasts or anomaly accuracy claims.
Existing Isolation Forest reports remain separate. Use validation for
selection and reserve test results for final reporting.

[Observed activity](P1_FUNCTIONAL_ACCEPTANCE.md) uses eight positive-count
publication dates and never fills gaps. It is a separate descriptive metric.
The full-calendar method below remains available with reviewed evidence.

News counts use publication times in Pakistan. Default to insufficient
coverage. Only after independently verifying complete source histories
may the local operator supply IIPA_NEWS_COVERAGE as a JSON object with
an ISO cutoff timestamp and a sources array. Each entry has a source id
in id and the previous 15 consecutive Pakistan calendar dates in days
(YYYY-MM-DD). Include every enabled source. This is a manual attestation,
never inferred from poll frequency. Undated canonical stories block scoring.
Use the prior 14 days for robust comparison and compare successive seven-day
totals with a 15 percent change threshold. A same-day issuer match cannot
establish ordering or causality.

Follow [sentiment](SENTIMENT_EVALUATION.md) and [news](NEWS_EVALUATION.md)
review instructions. Share only blind CSVs and their instructions privately.
Copy completed CSVs back to the corresponding original frozen review folders
before scoring. Do not publish news, reviewer files, model artifacts, private
reports or authenticated screenshots.
