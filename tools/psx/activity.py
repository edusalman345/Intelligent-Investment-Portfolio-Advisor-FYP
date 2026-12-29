"""Local descriptive share volume. Do not infer prices, returns or labels."""
from collections import Counter, deque
from datetime import date
from services.analytics.src.ifms_analytics.intelligence import CONFIG, detect, trend
from market_model import evaluate


def profile(rows, sessions):
    if len(sessions) < 100 or sessions != sorted(set(sessions)):
        raise ValueError("Invalid session calendar")
    train, validation = (sessions[int(len(sessions) * n) - 1] for n in (.6, .8))
    volumes = {}
    for day, value in rows:
        if day in volumes or day not in sessions:
            raise ValueError("Ambiguous session")
        volumes[day] = value
    window = deque(maxlen=CONFIG["window"])
    samples, eligible = [], Counter()
    for day in sessions:
        value = volumes.get(day)
        if value is None or value <= 0 or int(value) != value:
            window.clear()
            continue
        split = "train" if day <= train else "validation" if day <= validation else "test"
        eligible[split] += 1
        window.append(float(value))
        if len(window) < window.maxlen:
            continue
        _, score = detect(list(window))
        direction, change = trend(list(window))
        samples.append(dict(trading_date=day, split=split, volume_z=score,
                            volume_change=change, volume_direction=direction,
                            anomaly=abs(score) >= CONFIG["mad"]))
    return dict(version="psx-volume-v1", train_end=train, validation_end=validation,
                samples=samples, eligible=eligible, window=window.maxlen)


def run():
    import academic
    from psycopg.types.json import Jsonb
    with academic.connection("analyst") as db:
        identities = db.execute("""
            SELECT DISTINCT release_id,asset_id,resolution_id,symbol
            FROM psx_private.reviewed_history WHERE series_code='STOCKWISE'
        """).fetchall()
        for rid, asset, resolution, symbol in identities:
            bounds = (rid, date(2026, 1, 1), date(2027, 1, 1))
            sessions = [r[0] for r in db.execute("""
                SELECT DISTINCT trading_date FROM psx_private.historical_observations
                WHERE release_id=%s AND trading_date>=%s AND trading_date<%s
                AND series_code='KSE100' ORDER BY trading_date""", bounds)]
            rows = db.execute("""
                SELECT trading_date,volume FROM psx_private.reviewed_history
                WHERE release_id=%s AND trading_date>=%s AND trading_date<%s
                AND asset_id=%s AND resolution_id=%s AND series_code='STOCKWISE'
                ORDER BY trading_date""", (*bounds, asset, resolution)).fetchall()
            data = profile(rows, sessions)
            for sample in data["samples"]:
                sample.update(asset_id=asset, resolution_id=resolution)
            report = evaluate(data)
            report.update(symbol=symbol, observations=len(rows))
            academic.authorize()
            db.execute("""INSERT INTO psx_private.market_reports(release_id,asset_id,report)
                VALUES(%s,%s,%s) ON CONFLICT DO NOTHING""", (rid, asset, Jsonb(report)))
            saved = db.execute("SELECT report FROM psx_private.extended_reports WHERE asset_id=%s",
                               (asset,)).fetchone()
            academic.require(saved and all(saved[0][key] == value for key, value in report.items()
                                           if key != "seconds"))
        academic.require(identities)
    print("Reviewed volume analysis complete", len(identities))


if __name__ == "__main__":
    try:
        run()
    except Exception as exc:
        import traceback
        print(type(exc).__name__, [(x.name, x.lineno) for x in traceback.extract_tb(exc.__traceback__)])
        raise SystemExit(1) from None
