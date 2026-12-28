from copy import deepcopy

import pytest

from ifms_analytics.intelligence import classify, detect, fit, run, trend


def sample():
    return {
        "synthetic": True,
        "articles": [
            {
                "id": str(day),
                "title": "Rising sales boost profit",
                "summary": "Strong growth",
                "discoveredAt": f"2026-01-0{day}T01:00:00Z",
                "ingestedAt": f"2026-01-0{day}T02:00:00Z",
                "assetIds": ["ABC"],
            }
            for day in (1, 2, 3)
        ],
        "bars": [
            {"symbol": "ABC", "date": f"2026-01-0{day}", "volume": volume, "close": 10 + day}
            for day, volume in enumerate([100, 101, 350], 1)
        ],
    }


def test_replay_is_deterministic_and_uses_prior_window():
    data = sample()
    result = run(data)
    assert result == run(deepcopy(data))
    assert all(report["passed"] for report in result["reports"].values())
    signals = {s["id"]: s for s in result["signals"]}
    assert signals["ABC-Trading volume-anomaly"]["severity"] == "High"
    assert signals["ABC-Trading volume-anomaly"]["baseline"] == 100.5
    assert signals["ABC-Trading volume-trend"]["direction"] == "Increasing"
    assert signals["ABC-News activity-anomaly"]["observed"] == 1
    assert signals["ABC-1"]["classification"] == "Positive"
    data["bars"][-1]["volume"] = 90
    assert result["dataset"] != run(data)["dataset"]


def test_abstain_and_missing_or_malformed_history():
    assert classify(fit(), "profit")[0] is None
    assert classify(fit(), "unknown tokens")[0] is None
    assert classify(fit(), "strong gains \u0628")[0] is None
    data = sample()
    data["bars"].pop()
    assert all(
        s["status"] == "insufficient" and s["severity"] is None
        for s in run(data)["signals"]
        if s.get("stream") == "Market"
    )
    data["bars"].append(data["bars"][0])
    with pytest.raises(ValueError):
        run(data)
    data["synthetic"] = False
    with pytest.raises(ValueError, match="Restricted"):
        run(data)


def test_shock_and_direction():
    assert detect([3, 3, 3, 3]) == (3, 0)
    assert detect([1, 1, 1, 10])[1] >= 3
    assert trend([12, 8, 4])[0] == "Decreasing"
    assert trend([12, 14, 12])[0] == "Stable"


def test_uninformative_classifier_fails_review_gate():
    from ifms_analytics.intelligence import average_precision, evaluate

    assert average_precision([(1, True), (1, False)]) == 0.5
    assert not evaluate({})["sentiment"]["passed"]
