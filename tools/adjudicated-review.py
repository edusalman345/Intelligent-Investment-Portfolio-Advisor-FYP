"""Offline P1 scoring. Never learn thresholds from the reviewer files."""
import argparse
import csv
import hashlib
import json
import os
import runpy
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent / ".tmp"
SHEETS = runpy.run_path(str(HERE / "review-packet.py"))["SHEETS"]
sent = runpy.run_path(str(HERE / "sentiment-evaluation.py"))
news = runpy.run_path(str(HERE / "news-evaluation.py"))
CATEGORIES = {
    "Earnings and financial results": "results", "Dividends": "dividend",
    "Corporate developments": "corporate", "Monetary policy": "monetary",
    "Economic developments": "economic", "Regulatory developments": "regulatory",
    "Development finance": "project finance", "Public announcement": "public announcement",
}


def require(ok, reason="Invalid or incomplete review"):
    if not ok:
        raise ValueError(reason)


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def table(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream, strict=True)
        rows = list(reader)
        require(rows and len(set(reader.fieldnames)) == len(reader.fieldnames))
        require(all(None not in row and None not in row.values() for row in rows))
        return rows


def index(rows):
    result = {(r["case"] if "case" in r else r["first"] + "/" + r["second"]): r for r in rows}
    require(len(result) == len(rows), "Duplicate review case")
    return result


def check_date(value):
    require(date.fromisoformat(value) <= date.today())


def consensus(root, sheet, fields, template, check, market=False):
    answers = []
    people = []
    for name in ("Reviewer-A", "Reviewer-B", "Final"):
        folder = root / name
        rows = index(table(folder / sheet))
        require(rows.keys() == template.keys(), "Unexpected case set")
        for key, row in rows.items():
            expected = template[key]
            require(list(row) == list(expected))
            require(all(row[k] == expected[k] for k in row if k not in fields), "Evidence changed")
            check(row, name == "Final")
        metadata = [r for r in table(folder / "reviewer.csv") if market or r["sheet"] == sheet]
        require(len(metadata) == 1)
        meta = metadata[0]
        code = meta["reviewer_code"].strip().casefold()
        require(code and meta["independent_yes_no"] == meta["no_predictions_seen_yes_no"] == "yes",
                "Reviewer declarations required")
        check_date(meta["review_date"])
        people.append(code)
        answers.append(rows)
    require(people[0] != people[1], "Two independent reviewers required")
    a, b, final = answers
    for key in template:
        for field in fields:
            require(final[key][field].strip(), "Incomplete final answer")
            if field in ("reason", "rationale"):
                continue
            x, y, z = (r[key][field] for r in answers)
            if x.strip() and x == y and not (market and x == "uncertain"):
                require(z == x, "Agreed label changed")
                continue
            logs = [r for r in table(root / "disagreements.csv") if
                    (r["case"] == key if market else
                     r["sheet"] == sheet and r["case_or_pair"] == key and r["field"] == field)]
            require(len(logs) == 1, "Missing or repeated adjudication")
            log = logs[0]
            require([x, y, z] == [log["A"], log["B"], log["decision"]] and log["reason"].strip())
            who = log["adjudicator_code"].strip().casefold()
            require(who and who not in people[:2], "Independent adjudicator required")
            check_date(log["date"])
    return final


def binary(pairs):
    tp = pairs.count((True, True))
    fp = pairs.count((False, True))
    fn = pairs.count((True, False))
    tn = pairs.count((False, False))
    return dict(n=len(pairs), tp=tp, fp=fp, fn=fn, tn=tn,
                precision=tp/(tp+fp) if tp+fp else None, recall=tp/(tp+fn) if tp+fn else None,
                f1=2*tp/(2*tp+fp+fn) if 2*tp+fp+fn else None,
                accuracy=(tp+tn)/len(pairs) if pairs else None)


def public(batch, verify):
    root = ROOT / "P1-Independent-Review"
    snapshots = read(ROOT / "m5-review/frozen.json")
    predictions = read(ROOT / "m4-review/private-predictions.json")["cases"]
    graph = read(ROOT / "p1-event-predictions.json")
    results = {}
    for sheet, fields in SHEETS.items():
        group, file = sheet.split("/")
        if batch != group:
            continue
        template = index(table(ROOT / "annotation-packet" / sheet))
        require(len(template) == 24)
        choices = {"sentiment.csv": sent["LABELS"], "categories.csv": news["CATEGORIES"],
                   "pairs.csv": ("yes", "no")}
        def check(r, final):
            def allowed(field, choices):
                return (not final and r[field] == "") or r[field] in choices
            if file in choices:
                require(allowed("label", choices[file]))
            elif file == "relations.csv":
                require(allowed("related", ("yes", "no")))
            else:
                require(allowed("status", ("confirmed", "proposed", "opinion", "uncertain", "none")))
                require(allowed("category", (*CATEGORIES.values(), "unknown")))
                require(allowed("issuer", ("OGDC", "PSO", "LUCK", "HBL", "SYS", "unknown")))
                require(allowed("priority", ("low", "moderate", "high", "unknown")))
        if file == "sentiment.csv":
            require(template.keys() == predictions.keys())
            require(all(p[2] in (*sent["LABELS"], None) for p in predictions.values()))
            require(all(sent["cell"](predictions[k][1]) == r["headline"] for k, r in template.items()))
        elif group == "Financial-news":
            header, cases = snapshots[file[:-4]]
            require(template.keys() == cases.keys())
            require(all(c[1] in choices[file] for c in cases.values()))
            require(all(list(r) == header and list(r.values())[1:-1] == cases[k][0] for k, r in template.items()))
        else:
            require(template.keys() == graph[file[:-4]].keys())
        if verify:
            for directory in ("Reviewer-A", "Reviewer-B", "Final"):
                incoming = index(table(root / directory / sheet))
                require(incoming.keys() == template.keys())
                for key, row in incoming.items():
                    require(list(row) == list(template[key]))
                    require(all(row[k] == template[key][k] for k in row if k not in fields))
                    check(row, False)
            continue
        rows = consensus(root, sheet, fields, template, check)
        if file == "sentiment.csv":
            results[file] = sent["metrics"](
                [(r["label"], predictions[k][2]) for k, r in rows.items()])
            results["alwaysNeutral"] = sent["metrics"]([(r["label"], "neutral") for r in rows.values()])
        elif file == "categories.csv":
            results[file] = sum(r["label"] == cases[k][1] for k, r in rows.items()) / len(rows)
        elif file == "pairs.csv":
            results[file] = binary([(r["label"] == "yes", cases[k][1] == "yes") for k, r in rows.items()])
        elif file == "relations.csv":
            results[file] = binary([(r["related"] == "yes", graph["relations"][k]) for k, r in rows.items()])
        else:
            def labels(k):
                return {CATEGORIES[c["label"]] for c in (graph["events"][k] or {}).get("classifications", [])}
            results[file] = {
                "categoryInPredictedSet": sum(r["category"] in (labels(k) or {"unknown"}) for k,r in rows.items()) / len(rows),
                "issuerAgreement": sum(r["issuer"] in ((graph["events"][k] or {}).get("assetIds") or ["unknown"])
                                       for k,r in rows.items()) / len(rows),
                "priorityAgreement": sum(r["priority"] == (((graph["events"][k] or {}).get("significance", {})
                                         .get("level") or "unknown").lower()) for k,r in rows.items()) / len(rows),
            }
    return results


def market(verify):
    import academic
    academic.authorize()
    base = Path(os.environ["PSX_CUSTODY"]) / "local"
    root = base / "P1-Volume-Review"
    for path in [root, root / "private-snapshot.json", root / "disagreements.csv"]:
        academic.restricted(path)
    with academic.connection("analyst") as db:
        db.execute("SET TRANSACTION READ ONLY")
        require(db.execute("SELECT count(*) FROM psx_private.dataset_releases WHERE state='ACTIVE' "
                           "AND rights_until>clock_timestamp()").fetchone()[0] == 1, "Authorization unavailable")
    snapshot = read(root / "private-snapshot.json")
    for name in ("Reviewer-A", "Reviewer-B", "Final"):
        for path in (root / name, root / name / "volume.csv", root / name / "reviewer.csv"):
            academic.restricted(path)
    rows = index(table(root / "Final/volume.csv"))
    cases = {c["id"]: c for c in snapshot["cases"]}
    require(len(rows) == len(cases) == len(snapshot["cases"]) and rows.keys() == cases.keys())
    for k, row in rows.items():
        require(list(row)[-2:] == ["label", "reason"])
        require(hashlib.sha256(",".join(list(row.values())[:-2]).encode()).hexdigest() == cases[k]["digest"])
    if verify:
        for directory in ("Reviewer-A", "Reviewer-B"):
            incoming = index(table(root / directory / "volume.csv"))
            require(incoming.keys() == rows.keys())
            for k, item in incoming.items():
                require(list(item) == list(rows[k]))
                require(list(item.values())[:-2] == list(rows[k].values())[:-2])
        return {}
    def check(row, final):
        require((not final and not row["label"]) or row["label"] in ("ordinary", "unusual", "uncertain"))
    final = consensus(root, "volume.csv", ["label", "reason"], rows, check, True)
    require(all(r["label"] != "uncertain" for r in final.values()), "Unresolved volume labels")
    return {model: binary([(r["label"] == "unusual", cases[k][model]) for k,r in final.items()])
            for model in ("model", "baseline")}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("batch", choices=["Sentiment", "Financial-news", "Events", "volume"])
    parser.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    def run():
        return market(args.verify_only) if args.batch == "volume" else public(args.batch, args.verify_only)
    try:
        result = run()
        if args.verify_only:
            print("Evidence aligned. Human scoring skipped.")
        else:
            require(result and result == run(), "Scoring mismatch")
            print(json.dumps(result, sort_keys=True, allow_nan=False))
    except Exception as error:
        parser.exit(1, "Scoring withheld. Check access, frozen evidence, labels and review declarations (" +
                    type(error).__name__ + ").\n")
