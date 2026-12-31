# Independent review coordinator

Open START-HERE.txt inside the local P1-Independent-Review directory. Preserve
the original private snapshots. Give each independent reviewer only their own
folder. Keep prediction files and the application out of sight. Never send
restricted market material to a reviewer without separate authorization.
Work in UTF-8 CSV with all fields imported as text. Do not sort the rows
independently of their IDs, modify evidence or open restricted attachments.

## Five sheets

Fill reviewer.csv for each sheet with a pseudonymous code, YYYY-MM-DD date,
and honest lowercase yes or no answers to both declarations. Both must be
yes for independent scoring. Leave notes optional. Never invent a second
reviewer. Two different codes alone cannot prove independence.

- Sentiment/sentiment.csv uses headline wording only. Fill label with
  positive for favorable implications, negative for adverse ones or neutral
  for balanced or descriptive language. Do not use neutral for uncertainty.
- Financial-news/categories.csv uses the main development in the headline.
  Use exactly Corporate announcements, Earnings and financial results,
  Dividends, Monetary policy, Economic developments, Commodity and sector
  developments, Regulatory developments or Unknown. The section READ-ME.txt
  defines each label.
- Financial-news/pairs.csv uses yes for the same reported development and
  no for different actions, subjects, amounts or periods. Shared names
  alone are insufficient.
- Events/events.csv uses the six final columns. Follow START-HERE.txt
  for status, category, entities, issuer, priority and rationale. Record
  what was actually approved. Separate a proposal from its execution.
- Events/relations.csv uses first and second as event case IDs. Mark related
  yes or no and give a rationale. Require subject, timing and entity evidence.
  Related developments can be distinct reports.

## Adjudication

Copy agreements to Final. For each difference or blank, enter the exact sheet
path from reviewer.csv, case ID (first/second for event pairs), field header,
A and B values, decision, reason, independent adjudicator code and YYYY-MM-DD
in disagreements.csv. Use one row per disputed field. Reasons and rationale
are free text and need a final explanation, not verbatim agreement. Record the
coordinator's declarations in Final/reviewer.csv for every sheet. Unresolved
answers must stay unscored. Preserve the original submissions.

## Market review

Use only the restricted custodian location under a current grant. Review
each target against the preceding ten sessions, oldest to newest. Blanks
are missing. Label unusual for clearly exceptional high or low volume,
ordinary for plausible routine variation or uncertain if insufficient.
Give a reason for every decision. Do not use later sessions or model flags.
A separate authorized adjudicator resolves disagreements and uncertain cases
in the local disagreements.csv. No screenshots, exports or redistribution.
Never open the private snapshot during review. Respect expiry and revocation.
Only volume-tail-v1 and its comparator have matching frozen case predictions.

## Scoring after adjudication

From the integrated root use Python 3.13 with the approved local environment.
Run python -B tools/adjudicated-review.py followed by one exact batch name
Sentiment, Financial-news, Events or volume. Append --verify-only to check
evidence without scoring. The volume batch requires the existing academic
authorization, custody path, tools/psx on PYTHONPATH and analyst connection.
Keep results local. Each scored run validates declarations, IDs, evidence,
legal labels and disagreements, then repeats the calculation for equality.
Descriptive event priority, issuer agreement, membership in the predicted
category set and pair metrics do not evaluate free-text rationales or every
entity. Never select models or adjust rules on these cases. Use a new held-out
set for any later revisions.

## GNews

Use https://gnews.io/register and https://gnews.io/student-education for
non-commercial academic access. Confirm permitted use for the intended
publisher metadata under https://gnews.io/terms. The optional local probe
uses the search endpoint documented at https://gnews.io/docs/search-endpoint.
Set GNEWS_API_KEY only in the local process. Running node tools/gnews-coverage.mjs
is offline. Add --live for up to 90 requests and optionally --end YYYY-MM-DD
for an exclusive Pakistan date within authorized history. Use an available
quota and avoid overlapping runs. It checks English Pakistani-source title
matches across 15 closed calendar days, at least a day behind now. It reports
only metadata counts, stops on HTTP failures and never persists content.
Neither complete pagination nor an empty search proves complete source
capture. Validate coverage independently before admitting data to analytics.
