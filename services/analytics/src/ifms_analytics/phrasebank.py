"""Opt-in academic benchmark. The pinned archive is handled in memory only."""

import hashlib
import io
import json
import re
import sys
import time
import zipfile
from collections import Counter
from pathlib import Path
from urllib.request import urlopen

URL = (
    "https://huggingface.co/datasets/takala/financial_phrasebank/resolve/main/"
    "data/FinancialPhraseBank-v1.0.zip"
)
DIGEST = "0e1a06c4900fdae46091d031068601e3773ba067c7cecb5b0da1dcba5ce989a6"
LABELS = ["negative", "neutral", "positive"]


def read_archive(data):
    if hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError("Unexpected Financial PhraseBank archive")
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        raw = archive.read("FinancialPhraseBank-v1.0/Sentences_AllAgree.txt")
    return raw.decode("latin1").splitlines()


def partition(lines):
    """Assign whole sentence templates without consulting their labels."""
    splits = [[], [], []]
    seen = {}
    for line in lines:
        sentence, label = line.rsplit("@", 1)
        if not sentence.strip() or label not in LABELS:
            raise ValueError("Invalid example")
        key = " ".join(sentence.lower().split())
        if key in seen:
            if seen[key] != label:
                raise ValueError("Conflicting duplicate")
            continue
        seen[key] = label
        template = " ".join(re.findall(r"[a-z]+", key))
        bucket = int(hashlib.sha256(template.encode()).hexdigest(), 16) % 10
        splits[0 if bucket < 7 else 1 if bucket == 7 else 2].append((sentence, label))
    return splits


def metrics(actual, predicted):
    cells = Counter(zip(actual, predicted, strict=True))
    matrix = [[cells[a, p] for p in LABELS] for a in LABELS]
    scores = Counter()
    for i, row in enumerate(matrix):
        tp, support, guesses = row[i], sum(row), sum(r[i] for r in matrix)
        scores["accuracy"] += tp / len(actual)
        scores["precision"] += tp / max(guesses, 1) / len(LABELS)
        scores["recall"] += tp / max(support, 1) / len(LABELS)
        scores["f1"] += 2 * tp / max(support + guesses, 1) / len(LABELS)
    return {k: round(v, 8) for k, v in scores.items()} | {"confusion": matrix}


def run(lines, artifact=None):
    from sklearn.dummy import DummyClassifier
    from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.naive_bayes import MultinomialNB
    from sklearn.pipeline import make_pipeline

    train, validation, test = partition(lines)
    x, y = zip(*train, strict=True)
    vx, vy = zip(*validation, strict=True)
    tx, ty = zip(*test, strict=True)
    candidates = {
        "Majority": DummyClassifier(strategy="most_frequent"),
        "Count NB": make_pipeline(CountVectorizer(), MultinomialNB()),
        "TF-IDF logistic": make_pipeline(
            TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True),
            LogisticRegression(C=5, class_weight="balanced", max_iter=500, random_state=0),
        ),
    }
    summary = {}
    for name, model in candidates.items():
        start = time.perf_counter()
        model.fit(x, y)
        duration = time.perf_counter() - start
        summary[name] = {
            "name": name,
            "seconds": round(duration, 6),
            "validationF1": metrics(vy, model.predict(vx))["f1"],
        }
    selected = max(summary, key=lambda name: summary[name]["validationF1"])
    for name, model in candidates.items():
        summary[name].update(metrics(ty, model.predict(tx)))
    report = {
        "version": "fpb-v1",
        "dataset": "Financial PhraseBank v1.0 (unanimous)",
        "labels": LABELS,
        "train": len(train),
        "validation": len(validation),
        "test": len(test),
        "models": list(summary.values()),
        "selected": selected,
    }
    if artifact:
        # Never serialize executable pickle objects. Keep vocabulary and weights private.
        if not artifact.is_absolute() or any(
            (p / ".git").exists() for p in artifact.resolve().parents
        ):
            raise ValueError("Choose a private location outside the checkout")
        if selected == "Majority":
            raise ValueError("No learned model selected")
        vectorizer, classifier = candidates[selected]
        params = (
            {
                "log_prior": classifier.class_log_prior_.tolist(),
                "log_prob": classifier.feature_log_prob_.tolist(),
            }
            if selected == "Count NB"
            else {
                "idf": vectorizer.idf_.tolist(),
                "coef": classifier.coef_.tolist(),
                "intercept": classifier.intercept_.tolist(),
            }
        )
        with artifact.open("x", encoding="utf-8") as out:
            json.dump(
                {
                    "report": report,
                    "model": selected,
                    "terms": vectorizer.get_feature_names_out().tolist(),
                    "classes": classifier.classes_.tolist(),
                    **params,
                },
                out,
            )
    return report


if __name__ == "__main__":
    with urlopen(URL, timeout=30) as response:
        lines = read_archive(response.read(1_000_000))
    result = run(lines, Path(sys.argv[1]) if len(sys.argv) > 1 else None)
    print(json.dumps(result, indent=2))
