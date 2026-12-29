import json
from math import log

import pytest

from ifms_analytics.sentiment import load_model, predict


def test_unseen_terms_abstain_and_repeated_terms_count():
    model = {
        "classes": ["negative", "neutral", "positive"],
        "terms": ["fall", "rise"],
        "log_prior": [log(1 / 3)] * 3,
        "log_prob": [[log(a), log(1 - a)] for a in (0.9, 0.5, 0.1)],
    }
    missing, balanced, up = predict(model, ["unknown", "fall rise", "RISE, rise!"])
    assert missing is None
    assert balanced["label"] == "neutral"
    assert up["label"] == "positive"
    assert up["score"] == pytest.approx(0.81 / (0.81 + 0.25 + 0.01))


def test_reject_spoofed_model(tmp_path):
    path = tmp_path / "model.json"
    path.write_text(json.dumps({"report": {"models": []}, "model": "Count NB"}))
    with pytest.raises(ValueError, match="Unexpected model"):
        load_model(path)
