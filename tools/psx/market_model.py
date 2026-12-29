"""Train only on reviewed, chronological historical windows. No price forecast."""
from collections import Counter
import time


def evaluate(profile):
    from sklearn import __version__
    from sklearn.ensemble import IsolationForest

    samples = profile["samples"]
    if not samples or any(b["trading_date"] <= a["trading_date"]
                          for a, b in zip(samples, samples[1:])):
        raise ValueError("Strict chronology required")
    if len({(s["asset_id"], s["resolution_id"]) for s in samples}) != 1:
        raise ValueError("Expected a single reviewed identity")
    partitions = {"train": [], "validation": [], "test": []}
    for item in samples:
        day = item["trading_date"]
        expected = ("train" if day <= profile["train_end"] else "validation"
                    if day <= profile["validation_end"] else "test")
        if expected != item["split"]:
            raise ValueError("Inconsistent split")
        partitions[expected].append(item)
    if len(partitions["train"]) < 60 or min(map(len, partitions.values())) < 10:
        raise ValueError("Insufficient eligible history")

    volume_only = profile["version"] == "psx-volume-v1"

    def matrix(items):
        if volume_only:
            return [[s["volume_z"], s["volume_change"]] for s in items]
        return [[s["close_z"], s["volume_z"], s["volume_change"]] for s in items]

    params = dict(n_estimators=200, contamination=0.05, random_state=42, n_jobs=1)
    model = IsolationForest(**params)
    start = time.perf_counter()
    model.fit(matrix(partitions["train"]))
    duration = time.perf_counter() - start
    results = {}
    for name, items in partitions.items():
        flags = model.predict(matrix(items)) == -1
        results[name] = {
            "size": len(items), "alerts": int(flags.sum()),
            "baseline": sum(s["anomaly"] for s in items),
            "both": sum(int(flag and s["anomaly"]) for flag, s in zip(flags, items, strict=True)),
            "start": items[0]["trading_date"].isoformat(), "end": items[-1]["trading_date"].isoformat(),
            "directions": dict(Counter(s["volume_direction"] for s in items)),
        }
    last = samples[-1]
    return {
        "version": "volume-isolation-v1" if volume_only else "isolation-v1", "features": profile["version"], "library": __version__,
        "config": params, "seconds": round(duration, 6), "partitions": results,
        "asOf": last["trading_date"].isoformat(), "trend": last["volume_direction"],
        "change": last["volume_change"], "alert": bool(flags[-1]), "baseline": last["anomaly"],
        "eligible": sum(profile["eligible"].values()), "window": profile["window"],
    }
