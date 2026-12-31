"""Prepare a private blind M5 review batch and score completed human labels."""

import argparse
import csv
import json
import random
import re
from collections import defaultdict
from itertools import combinations, zip_longest
from pathlib import Path

CATEGORIES = {
    "Corporate announcements", "Earnings and financial results", "Dividends",
    "Monetary policy", "Economic developments", "Commodity and sector developments",
    "Regulatory developments", "Unknown",
}
FIELDS = ("sourceId", "title", "summary", "publishedAt", "url")
SIZE = 24


def cell(value):
    # Text-only CSV. Defend against formula execution when opened in a spreadsheet.
    value = " ".join(value.split())
    return "'" + value if value.startswith(("=", "-", "+", "@")) else value


def prepare(feed, folder):
    if feed["synthetic"] is not False:
        raise ValueError("Only an explicitly public feed can be reviewed.")
    articles, groups, sources = {}, {}, defaultdict(list)
    for group in feed["groups"]:
        for article in [group["canonical"], *group["duplicates"]]:
            key = article["id"]
            if key in articles or article["category"] not in CATEGORIES:
                raise ValueError("Repeated article ID or unsupported category.")
            articles[key] = article
            groups[key] = group["canonical"]["id"]
            sources[article["sourceId"]].append(key)
    if len(articles) < 2:
        raise ValueError("At least two articles are required.")

    rng = random.Random(5173)
    pools = [sorted(sources[s]) for s in sorted(sources)]
    for pool in pools:
        rng.shuffle(pool)
    ids = [key for row in zip_longest(*pools) for key in row if key is not None][:96]
    text = {key: [cell(articles[key].get(f) or "") for f in FIELDS] for key in ids}
    categories = [(text[k], articles[k]["category"]) for k in ids[:SIZE]]

    # Mine difficult candidates independently of the grouping decisions under test.
    words = {k: set(re.findall(r"\w+", articles[k]["title"].casefold())) for k in ids}
    def similarity(pair):
        a, b = map(words.get, pair)
        return len(a & b) / max(1, len(a | b))

    pairs = list(combinations(ids, 2))
    rng.shuffle(pairs)
    ranked = sorted(pairs, key=similarity, reverse=True)
    cross = [p for p in ranked if articles[p[0]]["sourceId"] != articles[p[1]]["sourceId"]]
    selected = list(dict.fromkeys(cross[:8] + ranked[:16] + pairs))[:SIZE]
    rng.shuffle(selected)
    comparisons = [(text[a] + text[b], "yes" if groups[a] == groups[b] else "no") for a, b in selected]
    folder.mkdir()
    frozen = {}
    for name, items, fields in [
        ("categories", categories, list(FIELDS)),
        ("pairs", comparisons, [side + f for side in ("left_", "right_") for f in FIELDS]),
    ]:
        header = ["case", *fields, "label"]
        cases = {f"case-{n}": item for n, item in enumerate(items, 1)}
        frozen[name] = [header, cases]
        with (folder / (name + ".csv")).open("x", encoding="utf-8-sig", newline="") as out:
            writer = csv.writer(out)
            writer.writerow(header)
            for key, (data, _) in cases.items():
                writer.writerow([key, *data, ""])
    (folder / "frozen.json").write_text(json.dumps(frozen), encoding="utf-8")
    print(f"Prepared {len(categories)} articles and {len(comparisons)} pairs for human review.")


def reviewed(folder, frozen, name, choices):
    header, cases = frozen[name]
    with (folder / (name + ".csv")).open(encoding="utf-8-sig", newline="") as src:
        rows = csv.reader(src, strict=True)
        if next(rows, None) != header or not cases:
            raise ValueError(f"Missing data or invalid header in {name}.")
        results = []
        for n, row in enumerate(rows, 2):
            if not row or row[0] not in cases:
                raise ValueError(f"Unexpected or duplicate case in {name} at row {n}.")
            data, prediction = cases.pop(row[0])
            if row[1:-1] != data or row[-1] not in choices or prediction not in choices:
                raise ValueError(f"Changed evidence or invalid label in {name} at row {n}.")
            results.append((prediction, row[-1]))
        if cases:
            raise ValueError(f"Incomplete review in {name}.")
    return results


def score(folder):
    frozen = json.loads((folder / "frozen.json").read_text(encoding="utf-8"))
    articles = reviewed(folder, frozen, "categories", CATEGORIES)
    pairs = reviewed(folder, frozen, "pairs", {"yes", "no"})
    tp = pairs.count(("yes", "yes"))
    fp = pairs.count(("yes", "no"))
    fn = pairs.count(("no", "yes"))
    print(json.dumps({
        "articles": len(articles),
        "categoryAccuracy": sum(a == b for a, b in articles) / len(articles),
        "pairs": len(pairs), "tp": tp, "fp": fp, "fn": fn, "tn": pairs.count(("no", "no")),
        "duplicatePrecision": tp / (tp + fp) if tp + fp else None,
        "duplicateRecall": tp / (tp + fn) if tp + fn else None,
    }, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    create = sub.add_parser("prepare")
    create.add_argument("feed", type=Path)
    create.add_argument("folder", type=Path)
    sub.add_parser("score").add_argument("folder", type=Path)
    args = parser.parse_args()
    try:
        if args.command == "prepare":
            prepare(json.loads(args.feed.read_text(encoding="utf-8-sig"))["data"], args.folder)
        else:
            score(args.folder)
    except (KeyError, TypeError, AttributeError, OSError, ValueError, csv.Error) as exc:
        parser.exit(1, f"Review failed ({type(exc).__name__}). " +
                    (str(exc) if type(exc) is ValueError else "Check the input files.") + "\n")
