import json
from pathlib import Path

import pytest

from ifms_analytics.phrasebank import metrics, partition, read_archive


def test_integrity_before_parsing():
    with pytest.raises(ValueError, match="Unexpected"):
        read_archive(b"bad")


def test_keep_templates_together_and_drop_exact_duplicates():
    rows = ["Sales up 10.@positive", "SALES   UP 10.@positive", "Sales up 3!@neutral"]
    parts = partition(rows)
    assert sorted(map(len, parts)) == [0, 0, 2]
    assert partition(rows[::-1])[parts.index(max(parts, key=len))]
    with pytest.raises(ValueError, match="Conflicting"):
        partition(rows + ["Sales up 10.@negative"])


def test_macro_metrics_and_axes():
    actual = ["positive", "negative", "neutral", "neutral"]
    result = metrics(actual, ["positive", "positive", "neutral", "neutral"])
    assert result["accuracy"] == 0.75
    assert result["precision"] == 0.5
    assert result["recall"] == pytest.approx(2 / 3)
    assert result["f1"] == pytest.approx(5 / 9)
    assert result["confusion"] == [[0, 0, 1], [0, 2, 0], [0, 0, 1]]


def test_published_summary_is_consistent():
    report = json.loads((Path(__file__).parents[1] / "benchmark.json").read_text())
    assert sum(report[k] for k in ("train", "validation", "test")) == 2264 - 5
    assert report["selected"] == max(report["models"], key=lambda m: m["validationF1"])["name"]
    for model in report["models"]:
        pairs = [
            (report["labels"][i], report["labels"][j])
            for i, row in enumerate(model["confusion"])
            for j, count in enumerate(row)
            for _ in range(count)
        ]
        assert len(pairs) == report["test"]
        for key, value in metrics(*zip(*pairs, strict=True)).items():
            assert model[key] == value
