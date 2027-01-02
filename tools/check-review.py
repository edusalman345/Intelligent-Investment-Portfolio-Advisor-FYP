"""Regression check using the already published FPB matrices, never reviewer responses."""
import json
import runpy
from pathlib import Path

here = Path(__file__).resolve().parent
review = runpy.run_path(str(here / 'adjudicated-review.py'))
fpb = json.loads((here.parent / 'services/analytics/benchmark.json').read_text(encoding='utf8'))
labels = fpb['labels']
for model in fpb['models']:
    # Expand cell counts for metric arithmetic only. No case identities or new labels.
    counts = model['confusion']
    pairs = [(labels[i], labels[j]) for i, row in enumerate(counts)
             for j, count in enumerate(row) for _ in range(count)]
    assert len(pairs) == fpb['test']
    result = review['sent']['metrics'](pairs)
    assert result == review['sent']['metrics'](pairs[::-1])
    assert abs(model['accuracy'] - result['accuracy']) < 1e-7
    assert abs(model['f1'] - result['macroF1']) < 1e-7
    for key in ('precision', 'recall', 'f1'):
        # The frozen benchmark uses zero for unpredicted classes.
        macro = sum(result['classes'][label][key] or 0 for label in labels) / len(labels)
        assert abs(model[key] - macro) < 1e-7
    for i, label in enumerate(labels):
        score = review['binary']([(a == label, b == label) for a,b in pairs])
        assert score['tp'] == counts[i][i]
        assert score['tp'] + score['fn'] == sum(counts[i])
        assert score['tp'] + score['fp'] == sum(row[i] for row in counts)
        for field in ('precision', 'recall', 'f1'):
            assert score[field] == result['classes'][label][field]
print('Existing benchmark matrices reproduced. No held-out P1 labels used.')
