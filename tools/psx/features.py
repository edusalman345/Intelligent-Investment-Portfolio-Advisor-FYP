"""Private per-instrument profiles and end-of-session features. No I/O or grants.

Run from the repository root. Supply a single release and source series at a
time, with all its rows, including rejected observations. Only a trusted
reviewed projection may add eligibility fields. Never take them from a client.
The exchange session calendar and common inclusive split dates must be fixed
before analysis. Neither a missing session nor a rejected observation is filled.
"""

from collections import Counter, deque
from datetime import date
from decimal import Decimal

from services.analytics.src.ifms_analytics.intelligence import CONFIG, detect, trend

VERSION = "psx-close-volume-v1"
SPLITS = ("train", "validation", "test")
# Match migration 004 close_ok. Missing opens are acceptable only when
# the selected close and the other inputs are independently usable.
OPEN_ONLY = {"MISSING_OPEN"}


def _reason(row):
    if row["series_code"] != "STOCKWISE":
        return "non_equity_series"
    if not row["source_identifier"] or not str(row["source_identifier"]).strip():
        return "missing_identity"
    if not (row.get("selected") is True and row.get("asset_id") and row.get("resolution_id")):
        return "unresolved_identity"
    if row.get("ml_eligible") is not True:
        return "no_ml_approval"
    if row.get("corporate_actions_reviewed") is not True:
        return "unreviewed_actions"
    if row.get("close_verified") is not True or row.get("volume_verified") is not True:
        return "unverified_fields"
    close, volume, low, high = (row["reported_" + name] for name in ("close", "volume", "low", "high"))
    if not all(isinstance(v, Decimal) and v.is_finite() and v > 0 for v in (close, volume, low, high)):
        return "missing_or_nonpositive"
    if volume != volume.to_integral_value() or not low <= close <= high:
        return "invalid_range_or_volume"
    flags = set(row["quality_flags"])
    if "MISSING_OPEN" in flags:
        flags.discard("POSITIVE_VOLUME_INCOMPLETE")
    if flags - OPEN_ONLY:
        return "quality_flags"
    if row["structure_class"] == "INCOMPLETE" and "MISSING_OPEN" in flags:
        return None
    if row["structure_class"] != "VALID" or flags:
        return "invalid_structure"
    return None


def prepare(rows, *, release_id, sessions, train_end, validation_end):
    """Return an audit profile and observed features, never an accuracy estimate.

    A trusted caller must check current rights before obtaining rows and before
    consuming outputs. corporate_actions_reviewed means the observation is safe
    for comparison within the same resolution. Exclude affected sessions to
    reset the baseline. No adjusted prices or returns are inferred.
    """
    sessions = tuple(sessions)
    if (not release_id or not sessions or any(type(day) is not date for day in sessions)
            or tuple(sorted(set(sessions))) != sessions
            or train_end not in sessions or validation_end not in sessions
            or not train_end < validation_end < sessions[-1]):
        raise ValueError("Invalid release, session calendar or chronological boundaries")

    structures, flags, exclusions = Counter(), Counter(), Counter()
    calendar = set(sessions)
    by_date = {}
    identity = None
    for row in rows:
        source = row["series_code"], row["source_identifier"]
        if identity is None:
            identity = source
        if source != identity or row.get("release_id") != release_id:
            raise ValueError("Mixed instruments or releases")
        structures[row["structure_class"]] += 1
        flags.update(row["quality_flags"])
        day = row["trading_date"]
        if day not in calendar:
            exclusions["invalid_or_off_calendar"] += 1
        elif day in by_date:
            # The importer can mark only the second copy. Reject the entire key.
            if by_date[day] is not None:
                exclusions["duplicate_key"] += 1
            exclusions["duplicate_key"] += 1
            by_date[day] = None
        else:
            by_date[day] = row

    window = deque(maxlen=CONFIG["window"])
    samples = []
    eligible = Counter(dict.fromkeys(SPLITS, 0))
    evaluated = eligible.copy()
    previous = None
    for day in sessions:
        row = by_date.get(day)
        if row is None:
            window.clear()
            continue
        reason = _reason(row)
        if reason:
            exclusions[reason] += 1
            window.clear()
            continue
        key = row["asset_id"], row["resolution_id"]
        if key != previous:
            window.clear()
        previous = key
        split = "train" if day <= train_end else "validation" if day <= validation_end else "test"
        eligible[split] += 1
        # Keep exact source values intact. Only model computations use floats.
        window.append((day, float(row["reported_close"]), float(row["reported_volume"])))
        if len(window) < window.maxlen:
            continue
        closes = [item[1] for item in window]
        volumes = [item[2] for item in window]
        close_center, close_z = detect(closes)
        volume_center, volume_z = detect(volumes)
        label, delta = trend(volumes)
        evaluated[split] += 1
        samples.append({
            "asset_id": key[0], "resolution_id": key[1], "trading_date": day,
            "split": split, "start": window[0][0], "close_baseline": close_center,
            "volume_baseline": volume_center, "close_z": close_z, "volume_z": volume_z,
            "anomaly": max(abs(close_z), abs(volume_z)) >= CONFIG["mad"],
            "volume_direction": label, "volume_change": delta,
        })
    return {
        "version": VERSION, "release_id": release_id, "source": identity,
        "train_end": train_end, "validation_end": validation_end,
        "window": CONFIG["window"], "threshold": CONFIG["mad"], "trend_threshold": CONFIG["trend"],
        "observations": structures.total(), "first": min(by_date, default=None),
        "last": max(by_date, default=None), "absent_sessions": len(calendar) - len(by_date),
        "structures": dict(structures), "flags": dict(flags), "excluded": dict(exclusions),
        "eligible": dict(eligible), "evaluated": dict(evaluated), "samples": samples,
    }
