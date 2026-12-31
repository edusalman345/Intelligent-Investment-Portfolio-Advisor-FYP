"""Prepare a blind, stratified local event review from a frozen public feed."""
import csv
import json
import random
import sys
from itertools import combinations
from pathlib import Path

instructions = """Private event review. Import CSV columns as UTF-8 text. Keep case IDs unchanged.
Use headline, source, reference and permitted document evidence. Ignore model outputs.
For each record fill status (confirmed, proposed, opinion, uncertain, none), category,
entities (comma-separated names, sectors and institutions or unknown), issuer (OGDC,
PSO, LUCK, HBL, SYS or unknown), priority (low, moderate, high or unknown), and rationale.
Categories: results, dividend, corporate, monetary, economic, regulatory, project
finance, public announcement, unknown. Judge what was actually confirmed. Clearance
of a proposal does not prove execution. Publication and reference dates differ.
Assess editorial importance from scope and quantitative evidence, never price impact.
For each pair look up both cases. Mark related yes or no with a reason. Require
specific shared subject, matching issuer or institution, compatible category and
timing. Shared ticker alone is insufficient. Leave disputes blank for adjudication.
No model predictions are included. Do not redistribute, enable formulas or open
restricted attachments. This purposive sample cannot establish population accuracy.
"""


def safe(value):
    text = str(value or "")
    return "'" + text if text.lstrip().startswith(("=", "+", "-", "@")) else text


def prepare(feed, target):
    if feed["synthetic"] is not False:
        raise ValueError("Public snapshot required")
    rng = random.Random(5173)
    pool = [g["canonical"] for g in feed["groups"]]
    chosen = []
    for source, count in [("pk-references", 10), ("bis-sbp", 1),
                          ("world-bank-pk", 7), ("gov-uk-pk", 6)]:
        chosen.extend(rng.sample([a for a in pool if a["sourceId"] == source], count))
    rng.shuffle(chosen)
    target.mkdir(exist_ok=False)
    ids = {f"E{i:02d}": a for i, a in enumerate(chosen, 1)}
    with (target / "events.csv").open("x", newline="", encoding="utf-8-sig") as stream:
        out = csv.writer(stream)
        out.writerow("case source title factual_note reference_day published url status category entities issuer priority rationale".split())
        for key, a in ids.items():
            values = [a.get(k) for k in ("sourceId", "title", "summary", "sourceDate", "publishedAt", "url")]
            out.writerow([key, *map(safe, values), *([""] * 6)])
    pairs = list(combinations(ids, 2))
    rng.shuffle(pairs)
    # Include topical controls and same-company hard cases without using detector output.
    def priority(pair):
        a, b = (ids[k] for k in pair)
        if set(a["assetIds"]) & set(b["assetIds"]):
            return 0
        if all("monetary policy" in x["title"].lower() for x in (a, b)):
            return 0
        return 1 if a["sourceId"] == b["sourceId"] else 2

    sample = sorted(pairs, key=priority)[:18]
    sample.extend(rng.sample([pair for pair in pairs if priority(pair) == 2], 6))
    rng.shuffle(sample)
    with (target / "relations.csv").open("x", newline="", encoding="utf-8-sig") as stream:
        out = csv.writer(stream)
        out.writerow(["first", "second", "related", "rationale"])
        out.writerows((a, b, "", "") for a, b in sample)
    (target / "READ-ME.txt").write_text(instructions, encoding="utf8")


if __name__ == "__main__":
    prepare(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))["data"], Path(sys.argv[2]))
