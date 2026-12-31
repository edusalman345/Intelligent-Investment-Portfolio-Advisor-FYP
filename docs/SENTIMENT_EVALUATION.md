# Independent Pakistani headline sentiment review

This is a small, intentionally issuer-enriched sample from the authenticated
public news feed. It is separate from the Financial PhraseBank experiment.
No publisher body text, credentials, cookies, PSX market records or fabricated
labels are needed. The script uses Python 3.11+ and the standard library.

## Reviewer

Give the reviewer only sentiment.csv and READ-ME.txt. Keep the folder, model
predictions, original feed and application screens private from the reviewer.
Use UTF-8 CSV and import every column as text. The three allowable labels
are negative, neutral and positive. Follow the included headline-only guide.
Have a second independent reviewer resolve uncertain cases before scoring.
Document the review date, reviewer independence and any adjudication separately.
Do not train or tune on the reviewed cases. See [news evaluation](NEWS_EVALUATION.md)
for the separate M5 category and duplicate review.

## Operator

Use the same authorized news snapshot for selection and model inference.
Keep files in ignored local storage. The example uses a new folder each time.
Never replace an existing review or show predictions before annotation.

```powershell
python -B tools/sentiment-evaluation.py prepare .tmp/m5-public.json .tmp/m4-review
python -B tools/sentiment-evaluation.py freeze .tmp/m4-review .tmp/m4-predictions.json
# After the reviewer fills only the label column
python -B tools/sentiment-evaluation.py score .tmp/m4-review
```

Prepare reads a news response envelope with data.synthetic false. It selects
up to eight issuer-linked canonical headlines, then samples across sources and
any remaining issuer headlines up to 24 total. Duplicate title text is excluded.
The seed is 5173. Selection uses no sentiment scores or human labels.

Freeze reads the sentiment API response envelope with data.model and
data.predictions. It requires an exact ID and title match for every case
and records the model version and labels privately. Freeze before review.
Score checks for changed headlines, unexpected or repeated cases, invalid
labels and incomplete reviews. A missing prediction is an error. An explicit
null prediction is a model abstention, counted as incorrect for accuracy
and included in actual class support. The confusion matrix has human labels
on rows and model predictions on columns, with a separate abstention column.
Precision or recall with a zero denominator is null. Class F1 and the
three-class macro F1 are withheld when relevant human support is absent.
The baseline always predicts neutral. Metrics describe only this sample.
A CSV cannot establish reviewer independence or geographic generalization.
