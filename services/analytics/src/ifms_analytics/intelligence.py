"""Deterministic synthetic-only CPU pipeline. No DB, credentials or network."""

import hashlib
import json
import math
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from statistics import mean, median

# Original English examples. Holdout stories are separate from training.
TRAIN = {
    "Positive": [
        "strong growth lifts profit",
        "rising sales boost earnings",
        "profit increase gains",
    ],
    "Negative": [
        "weak sales reduce profit",
        "falling demand deepens losses",
        "lower earnings decline",
    ],
    "Neutral": [
        "research note compares assumptions",
        "planning briefing considers scenarios",
        "board schedules meeting",
    ],
}
TEST = {
    "Positive": ["earnings growth lifts sales", "strong gains", "rising demand boost"],
    "Negative": ["earnings decline deepens", "weak demand", "falling sales reduce earnings"],
    "Neutral": ["meeting schedules", "planning note", "research briefing"],
}
# Six synthetic symbol-weeks, one three-observation detection window per week.
REPLAY = [
    ([11, 10, 11], False, "Stable"),
    ([9, 10, 31], True, "Increasing"),
    ([10, 11, 2], True, "Decreasing"),
    ([20, 21, 26], False, "Increasing"),
    ([19, 20, 14], False, "Decreasing"),
    ([30, 31, 30], False, "Stable"),
]
CONFIG = {"alpha": 1, "abstain": 0.55, "trend": 0.15, "mad": 3, "floor": 0.1, "window": 10}


def digest(obj):
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


def words(text):
    return re.findall("[a-z]+", text.lower())


def fit():
    return {label: Counter(words(" ".join(texts))) for label, texts in TRAIN.items()}


def classify(model, text):
    vocabulary = set().union(*model.values())
    tokens = [t for t in words(text) if t in vocabulary]
    if not tokens or len(words(text)) < 2 or any(ord(c) > 127 and c.isalpha() for c in text):
        return None, None
    scores = {}
    for label, counts in model.items():
        total = sum(counts.values()) + CONFIG["alpha"] * len(vocabulary)
        scores[label] = sum(math.log((counts[t] + CONFIG["alpha"]) / total) for t in tokens)
    best = max(scores, key=scores.get)
    confidence = 1 / sum(math.exp(score - scores[best]) for score in scores.values())
    return best if confidence >= CONFIG["abstain"] else None, confidence


def detect(values):
    # Fit to prior observations only. Relative floor prevents constant windows exploding.
    history = values[:-1]
    center = median(history)
    spread = median(abs(v - center) for v in history)
    scale = max(1.4826 * spread, CONFIG["floor"] * abs(center), 0.5)
    z = (values[-1] - center) / scale
    return center, z


def trend(values):
    half = len(values) // 2
    start = mean(values[:half])
    delta = (mean(values[-half:]) - start) / max(start, 1)
    return (
        "Stable" if abs(delta) < CONFIG["trend"] else "Increasing" if delta > 0 else "Decreasing"
    ), delta


def macro(pairs):
    classes = sorted({actual for actual, _ in pairs})

    def f1(label):
        tp = sum(a == b == label for a, b in pairs)
        return 2 * tp / sum((a == label) + (b == label) for a, b in pairs)

    return mean(f1(label) for label in classes)


def average_precision(scored):
    # Step integral over recall. Include tied scores at the same threshold.
    positives = sum(actual for _, actual in scored)
    previous = 0
    area = 0
    for threshold in sorted({score for score, _ in scored}, reverse=True):
        selected = [actual for score, actual in scored if score >= threshold]
        hits = sum(selected)
        area += (hits - previous) / positives * hits / len(selected)
        previous = hits
    return area


def evaluate(model):
    sentiment = [
        (label, classify(model, text)[0]) for label, texts in TEST.items() for text in texts
    ]
    trends = [(label, trend(v)[0]) for v, _, label in REPLAY]
    scored = [(abs(detect(v)[1]), actual) for v, actual, _ in REPLAY]
    incidents = [(actual, score >= CONFIG["mad"]) for score, actual in scored]
    recall = sum(a and b for a, b in incidents) / sum(a for a, _ in incidents)
    reports = {}
    for kind, pairs, value, threshold in [
        ("sentiment", sentiment, macro(sentiment), 0.65),
        ("anomaly", incidents, recall, 0.7),
        ("trend", trends, macro(trends), 0.60),
    ]:
        support = Counter(str(a) for a, _ in pairs)
        metric = "Incident recall" if kind == "anomaly" else "Macro-F1"
        notes = f"Synthetic validation only. Class support {dict(support)}."
        if kind == "anomaly":
            notes += f" False alerts {sum(b and not a for a, b in pairs)}."
        else:
            notes += f" Abstentions {sum(b is None for _, b in pairs)}."
        reports[kind] = {
            "support": len(pairs),
            "note": notes,
            "splitId": digest(TEST if kind == "sentiment" else REPLAY),
            "period": {"from": "2026-01-01", "to": f"2026-01-{len(pairs):02}"},
            "metrics": [
                {"name": metric, "value": value, "criterion": f">= {threshold} synthetic only"}
            ],
            "passed": value >= threshold,
        }
    false_rate = sum(b and not a for a, b in incidents) / len(incidents)
    reports["anomaly"]["metrics"].extend(
        [
            {
                "name": "False alerts / symbol-week",
                "value": false_rate,
                "criterion": "<= 2 synthetic only",
            },
            {"name": "PR-AUC", "value": average_precision(scored), "criterion": "Step integral"},
        ]
    )
    reports["anomaly"]["passed"] &= false_rate <= 2
    for kind in ("trend", "anomaly"):
        reports[kind]["period"]["to"] = "2026-02-11"
    for kind, pairs, baseline in [("sentiment", sentiment, "Neutral"), ("trend", trends, "Stable")]:
        score = macro([(actual, baseline) for actual, _ in pairs])
        reports[kind]["note"] += f" Constant {baseline} baseline macro-F1 {score:.3f}."
        reports[kind]["passed"] &= macro(pairs) > score
    return reports


def activity(asset, rows, measure, version):
    if not rows:
        return []
    rows = rows[-CONFIG["window"] :]
    dates = [r["date"] for r in rows]
    values = [r["value"] for r in rows]
    market = measure != "News activity"
    observed = max(row["timestamp"] for row in rows)
    common = {
        "assetId": asset,
        "observedAt": observed,
        "modelVersion": version,
        "articleIds": [i for r in rows for i in r.get("ids", [])],
        "status": "insufficient",
        "note": "At least three observed dates are required.",
    }
    window = {"from": dates[0], "to": dates[-1]}
    key = f"{asset}-{measure}"
    anomaly = {
        **common,
        "kind": "anomaly",
        "id": key + "-anomaly",
        "title": f"{asset} {measure.lower()} check",
        "stream": "Market" if market else "News",
        "severity": None,
        "observed": values[-1],
        "baseline": None,
        "unit": {"Closing price": "PKR", "Trading volume": "shares"}.get(measure, "articles"),
        "baselineWindow": {**window, "to": dates[-2] if len(rows) > 1 else dates[0]},
        "magnitude": None,
        "marketEvidence": [
            {
                "title": f"{asset} {measure.lower()} ({len(rows)} sessions)",
                "source": "Synthetic price history",
                "asOf": observed,
            }
        ]
        if market
        else [],
    }
    direction = {
        **common,
        "kind": "trend",
        "id": key + "-trend",
        "title": f"{asset} {measure.lower()} trend",
        "measure": measure,
        "direction": None,
        "strength": None,
        "window": window,
        "coverage": f"{len(rows)} observed dates",
        "points": [{"date": r["date"], "value": r["value"]} for r in rows],
    }
    if len(rows) >= 3:
        baseline, z = detect(values)
        label, delta = trend(values)
        note = "Observed dates only. Missing dates are not counted as zero."
        unusual = abs(z) >= CONFIG["mad"]
        anomaly.update(
            status="ready",
            baseline=baseline,
            magnitude=f"{z:+.2f} robust deviations",
            severity=("High" if abs(z) >= 5 else "Moderate") if unusual else None,
            note=note if unusual else "Within the baseline threshold. " + note,
        )
        direction.update(status="ready", direction=label, strength=f"{delta:+.1%}", note=note)
    return [anomaly] if measure == "Closing price" else [anomaly, direction]


def run(data):
    if data["synthetic"] is not True:
        raise ValueError("Restricted inputs")
    model = fit()
    reports = evaluate(model)
    manifest = {
        "text": digest(TRAIN),
        "validation": digest([TEST, REPLAY]),
        "config": digest(CONFIG),
    }
    artifact = {
        "counts": model,
        "config": CONFIG,
        "pipeline": "nb-mad-halves-1",
        "manifest": manifest,
    }
    version = "synthetic-" + digest(artifact)[:12]
    signals = []
    news = defaultdict(lambda: defaultdict(list))
    for item in data["articles"]:
        label, confidence = classify(model, item["title"] + " " + item["summary"])
        stamp = item["discoveredAt"]
        day = (datetime.fromisoformat(stamp) + timedelta(hours=5)).date().isoformat()
        for asset in item["assetIds"] or ["Market"]:
            signals.append(
                {
                    "kind": "sentiment",
                    "id": asset + "-" + item["id"],
                    "assetId": asset,
                    "title": item["title"],
                    "observedAt": item["ingestedAt"],
                    "modelVersion": version,
                    "articleIds": [item["id"]],
                    "classification": label,
                    "confidence": confidence,
                    "status": "ready" if label else "low-confidence",
                    "note": "English synthetic classifier. Score is uncalibrated."
                    if label
                    else "Insufficient English evidence or ambiguous sentiment.",
                }
            )
            news[asset][day].append(item)
    for asset, days in news.items():
        rows = [
            {
                "date": day,
                "timestamp": max(i["ingestedAt"] for i in items),
                "ids": [i["id"] for i in items],
                "value": len(items),
            }
            for day, items in sorted(days.items())
        ]
        signals.extend(activity(asset, rows, "News activity", version))
    bars = defaultdict(list)
    for bar in data["bars"]:
        if bar["close"] <= 0 or bar["volume"] < 0:
            raise ValueError("Invalid historical input")
        bars[bar["symbol"]].append(bar)
    for asset, history in sorted(bars.items()):
        if len({bar["date"] for bar in history}) != len(history):
            raise ValueError("Duplicate session")
        for measure, key in [("Trading volume", "volume"), ("Closing price", "close")]:
            rows = [
                {"date": b["date"], "timestamp": b["date"] + "T11:00:00Z", "value": b[key]}
                for b in sorted(history, key=lambda b: b["date"])
            ]
            signals.extend(activity(asset, rows, measure, version))
    return {
        "version": version,
        "artifact": artifact,
        "digest": digest(artifact),
        "dataset": digest([TRAIN, TEST, REPLAY, data]),
        "reports": reports,
        "signals": signals,
    }


if __name__ == "__main__":
    print(json.dumps(run(json.load(sys.stdin)), allow_nan=False))
