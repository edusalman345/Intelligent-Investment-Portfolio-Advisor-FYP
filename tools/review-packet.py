"""Bundle five frozen, blank review sheets without exposing model predictions."""
import csv
import json
from pathlib import Path
import shutil
import sys

SHEETS = {
    "Sentiment/sentiment.csv": ["label"],
    "Financial-news/categories.csv": ["label"],
    "Financial-news/pairs.csv": ["label"],
    "Events/events.csv": ["status", "category", "entities", "issuer", "priority", "rationale"],
    "Events/relations.csv": ["related", "rationale"],
}
GUIDE = """IIPA independent review | private academic use

Coordinator
Give each independent reviewer only their own folder, including this guide.
Keep responses separate until both have submitted. Never show model output.
Use reviewer codes, not names or emails. Record independence and dates in
reviewer.csv. Keep a read-only copy of each original submission.

Reviewer
Open each CSV as UTF-8, all columns as text. Disable formulas. Keep file
names and all reference fields unchanged. Read the instructions in each
section before filling the last column or the last six fields of events.csv.
Use exact labels. Each of the five sheets has 24 items. For sentiment use
only headline wording. Sources are provided separately for provenance.
In Events, use the case IDs from events.csv to label relations.csv.
Blank dates are unknown. Never treat a missing date as a zero-activity day.
Do not consult the app, another reviewer or model output. Leave uncertain
answers blank for adjudication. Save as UTF-8 CSV. No sharing outside this review.

Event definitions
confirmed = an explicitly documented action, even if only a proposal was approved
proposed = a suggested or planned action without confirmation
opinion = commentary or prediction, uncertain = evidence does not resolve it
none = no identifiable financial development
results = earnings or operating figures, dividend = a payout declaration
corporate = other issuer action, monetary = central bank policy
economic = wider economic development, regulatory = oversight or legal decision
project finance = funding of a specific project
public announcement = a report confirming only that a public update was issued
unknown = evidence too weak to classify
low = narrow routine update, moderate = material single issuer or sector matter
high = broad economic or policy scope, unknown = scope not established

Adjudicator
Compare by sheet and case ID, or ordered pair of event IDs. Copy agreed
labels into Final. Log each blank or difference in disagreements.csv.
An independent adjudicator must reread the cited evidence without predictions,
record the decision and reason, and fill only resolved labels in Final.
Leave unresolved cases blank. Do not report full metrics with missing labels.
Keep evaluation fixed. Never adjust thresholds or rules to improve these scores.
"""


def write(path, rows):
    with path.open("x", encoding="utf-8-sig", newline="") as stream:
        csv.writer(stream).writerows(rows)


def prepare(root, target):
    source = root / "annotation-packet"
    feed = json.loads((root / "m5-public.json").read_text(encoding="utf-8-sig"))["data"]
    if feed["synthetic"] is not False:
        raise ValueError("Expected public snapshot")
    by_id = {g["canonical"]["id"]: g["canonical"] for g in feed["groups"]}
    cases = json.loads((root / "m4-review/cases.json").read_text(encoding="utf8"))
    citations = [["case", "source", "url"]]
    for key, (article, headline) in cases.items():
        item = by_id[article]
        if item["title"] != headline or not item["url"].startswith("https://"):
            raise ValueError("Source mismatch")
        citations.append([key, item["sourceId"], item["url"]])
    for file, fields in SHEETS.items():
        with (source / file).open(encoding="utf-8-sig", newline="") as stream:
            rows = list(csv.DictReader(stream))
        if len(rows) != 24 or any(row[k] != "" for row in rows for k in fields):
            raise ValueError("Expected 24 unlabeled cases per sheet")
        if any(v.lstrip().startswith(("=", "+", "-", "@")) for row in rows for v in row.values()):
            raise ValueError("Unsafe spreadsheet cell")
        if file.startswith("Sentiment") and set(cases) != {row["case"] for row in rows}:
            raise ValueError("Missing source reference")
    target.mkdir(exist_ok=False)
    (target / "START-HERE.txt").write_text(GUIDE, encoding="utf8")
    write(target / "disagreements.csv", [["sheet", "case_or_pair", "field", "A", "B", "decision",
                                          "reason", "adjudicator_code", "date"]])
    for reviewer in ("Reviewer-A", "Reviewer-B", "Final"):
        folder = target / reviewer
        for file in SHEETS:
            dest = folder / file
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source / file, dest)
            shutil.copyfile((source / file).with_name("READ-ME.txt"), dest.with_name("READ-ME.txt"))
        shutil.copyfile(target / "START-HERE.txt", folder / "START-HERE.txt")
        write(folder / "Sentiment/sources.csv", citations)
        write(folder / "reviewer.csv", [["sheet", "reviewer_code", "review_date", "independent_yes_no",
                                         "no_predictions_seen_yes_no", "notes"],
                                        *[[name, "", "", "", "", ""] for name in SHEETS]])


if __name__ == "__main__":
    prepare(Path(sys.argv[1]), Path(sys.argv[2]))
