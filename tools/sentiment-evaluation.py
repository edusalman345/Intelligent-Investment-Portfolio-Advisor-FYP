"""Blind headline sentiment review for an authorized private M5 feed."""

import argparse
import csv
import json
import random
from collections import defaultdict
from itertools import zip_longest
from pathlib import Path

LABELS = ("negative", "neutral", "positive")
HEADER = ["case", "headline", "label"]
INSTRUCTIONS = """Pakistan financial headline review

Open sentiment.csv as UTF-8 text. Keep all columns as text. Fill only the
label column. Do not edit headlines or case numbers. Save as UTF-8 CSV.

Judge only the financial implication explicitly conveyed by the headline
for the company or economic subject mentioned. Ignore outside knowledge,
the linked article, later price changes and any model outputs. Enter one
lowercase word per row.

positive - Favorable financial change or clearly beneficial development.
negative - Adverse financial change or clearly harmful development.
neutral  - Descriptive, balanced or no clear directional implication.

If uncertain, leave blank for independent adjudication. Do not use neutral
to skip a difficult case. Record the review date and reviewer independence
separately. Do not look at the model outputs until review is complete.
"""


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def save(path, value):
    with path.open("x", encoding="utf-8") as stream:
        json.dump(value, stream, ensure_ascii=False, allow_nan=False)


def cell(title):
    text = " ".join(title.split())
    return "'" + text if text.startswith(("=", "-", "+", "@")) else text


def prepare(feed, folder):
    if feed["synthetic"] is not False:
        raise ValueError("Requires a public, non-synthetic news feed.")
    articles, by_source, linked = {}, defaultdict(list), []
    titles = set()
    for group in feed["groups"]:
        row = group["canonical"]
        key = row["id"]
        title = cell(row["title"])
        if not key or not title or key in articles:
            raise ValueError("Missing title or invalid canonical ID.")
        if title in titles:
            continue
        titles.add(title)
        articles[key] = row["title"]
        if row["assetIds"]:
            linked.append(key)
        else:
            by_source[row["sourceId"]].append(key)

    rng = random.Random(5173)
    pools = [sorted(linked), *(sorted(by_source[k]) for k in sorted(by_source))]
    for pool in pools:
        rng.shuffle(pool)
    # Include all pilot issuer references up to eight, then balance across sources.
    extra = [k for batch in zip_longest(*pools[1:], pools[0][8:]) for k in batch if k]
    sample = (pools[0][:8] + extra)[:24]
    if not sample:
        raise ValueError("No eligible headlines.")
    rng.shuffle(sample)
    cases = {f"headline-{i:02d}": [key, articles[key]] for i, key in enumerate(sample, 1)}
    folder.mkdir()
    save(folder / "cases.json", cases)
    with (folder / "sentiment.csv").open("x", encoding="utf-8-sig", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(HEADER)
        for case, (_, title) in cases.items():
            writer.writerow([case, cell(title), ""])
    (folder / "READ-ME.txt").write_text(INSTRUCTIONS, encoding="utf-8")
    print(f"Prepared {len(cases)} unlabeled headlines.")


def freeze(folder, data):
    cases = read(folder / "cases.json")
    if not isinstance(data["model"], str) or not data["model"].strip():
        raise ValueError("A model version is required.")
    lookup = {}
    for item in data["predictions"]:
        if item["id"] in lookup:
            raise ValueError("Duplicate prediction ID.")
        lookup[item["id"]] = item
    predictions = {}
    for case, (key, title) in cases.items():
        item = lookup.get(key)
        if not item or title != item["title"]:
            raise ValueError("Missing prediction or changed headline.")
        label = item["label"]
        if label is not None and label not in LABELS:
            raise ValueError("Invalid prediction label.")
        predictions[case] = [key, title, label]
    save(folder / "private-predictions.json", {"model": data["model"], "cases": predictions})
    print(f"Saved private predictions for {len(cases)} cases.")


def metrics(pairs):
    columns = (*LABELS, None)
    matrix = [[pairs.count((actual, predicted)) for predicted in columns] for actual in LABELS]
    scores = {}
    for i, label in enumerate(LABELS):
        tp, actual, predicted = matrix[i][i], sum(matrix[i]), sum(row[i] for row in matrix)
        scores[label] = {
            "support": actual,
            "precision": tp / predicted if predicted else None,
            "recall": tp / actual if actual else None,
            "f1": 2 * tp / (actual + predicted) if actual else None,
        }
    return {
        "accuracy": sum(a == b for a, b in pairs) / len(pairs),
        "confusion": {"actual": LABELS, "predicted": (*LABELS, "abstained"), "counts": matrix},
        "classes": scores,
        "macroF1": sum(v["f1"] for v in scores.values()) / len(LABELS)
        if all(v["support"] for v in scores.values()) else None,
    }


def score(folder):
    private = read(folder / "private-predictions.json")
    cases = private["cases"]
    pairs = []
    with (folder / "sentiment.csv").open(encoding="utf-8-sig", newline="") as src:
        rows = csv.reader(src, strict=True)
        if next(rows, None) != HEADER or not cases:
            raise ValueError("Invalid CSV or empty snapshot.")
        for n, row in enumerate(rows, 2):
            if len(row) != 3 or row[0] not in cases:
                raise ValueError(f"Invalid or repeated case at row {n}.")
            _, title, label = cases.pop(row[0])
            if cell(title) != row[1] or row[2] not in LABELS or label not in (*LABELS, None):
                raise ValueError(f"Changed headline or missing/invalid label at row {n}.")
            pairs.append((row[2], label))
    if cases:
        raise ValueError("Incomplete review.")
    return {
        "model": private["model"], "size": len(pairs),
        "classified": sum(b is not None for _, b in pairs),
        "modelMetrics": metrics(pairs),
        "alwaysNeutral": metrics([(a, "neutral") for a, _ in pairs]),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    prepare_cmd = sub.add_parser("prepare")
    prepare_cmd.add_argument("feed", type=Path)
    prepare_cmd.add_argument("folder", type=Path)
    freeze_cmd = sub.add_parser("freeze")
    freeze_cmd.add_argument("folder", type=Path)
    freeze_cmd.add_argument("predictions", type=Path)
    sub.add_parser("score").add_argument("folder", type=Path)
    args = parser.parse_args()
    try:
        if args.command == "prepare":
            prepare(read(args.feed)["data"], args.folder)
        elif args.command == "freeze":
            freeze(args.folder, read(args.predictions)["data"])
        else:
            print(json.dumps(score(args.folder), indent=2))
    except (KeyError, TypeError, AttributeError, OSError, ValueError, csv.Error) as exc:
        parser.exit(1, str(exc) + "\n" if type(exc) is ValueError else "Check the input files.\n")
