"""Local academic inference using the validation-selected PhraseBank Count NB."""

import hashlib
import json
import math
import os
import re
import sys
from pathlib import Path

# Pinned fpb-v1 report, classes, vocabulary and parameters. Exclude machine timings.
DIGEST = "2854ed846d8143f3511c425d06c36f07d7fe4ac4be5498e303c0c211d14ceab2"


def load_model(path):
    if not path.is_absolute() or not path.is_file() or path.stat().st_size > 2_000_000:
        raise ValueError("Invalid model path")
    model = json.loads(path.read_text(encoding="utf-8"))
    for entry in model["report"]["models"]:
        entry.pop("seconds", None)
    payload = json.dumps(model, sort_keys=True, separators=(",", ":")).encode()
    if hashlib.sha256(payload).hexdigest() != DIGEST:
        raise ValueError("Unexpected model")
    return model


def predict(model, titles):
    # CountVectorizer's lowercase Unicode unigrams, including repeated terms.
    vocabulary = {term: i for i, term in enumerate(model["terms"])}
    results = []
    for title in titles:
        tokens = re.findall(r"(?u)\b\w\w+\b", title.lower())
        indices = [vocabulary[token] for token in tokens if token in vocabulary]
        if not indices:
            results.append(None)
            continue
        scores = [
            prior + math.fsum(row[i] for i in indices)
            for prior, row in zip(model["log_prior"], model["log_prob"], strict=True)
        ]
        best = max(range(len(scores)), key=scores.__getitem__)
        score = 1 / math.fsum(math.exp(value - scores[best]) for value in scores)
        results.append({"label": model["classes"][best], "score": score})
    return results


if __name__ == "__main__":
    model = load_model(Path(os.environ["IIPA_SENTIMENT_MODEL"]))
    print(json.dumps(predict(model, json.load(sys.stdin))))
