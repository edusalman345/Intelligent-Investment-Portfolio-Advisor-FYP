# M9 Forecasting Engine UI evidence

These full-page captures use authenticated synthetic PSX data and PKR closing
prices. Desktop captures use a 1440 × 1000 viewport. The mobile capture uses
390 × 844. Forecast horizons and numeric results come from the study fixtures.

| Scope | What to inspect | Screenshots |
| --- | --- | --- |
| Overview | Asset selector, latest synthetic close estimate, historical coverage, model version, forecast timestamp and available run states. | [Forecasting overview](forecast-overview-desktop.png) |
| FCST-01 · Historical trend analysis | Date filters, closes and observation timestamps, source and holdout boundaries, M3 sample market link, and incomplete PSO history. | [Historical trend and data table](forecast-history-desktop.png) · [Stale history and missing values](forecast-history-gap-desktop.png) |
| FCST-02 · Model training | Administrator-only run history, model and dataset versions, timestamps, statuses and parameters. | [Training runs](forecast-training-desktop.png) |
| FCST-03 · Forecast generation | Horizon selection, separate observed and estimated series, recorded input cutoff and generation time, and insufficient history. | [Generated synthetic result](forecast-generation-desktop.png) · [Insufficient sample history](forecast-insufficient-desktop.png) |
| FCST-04 · Forecast evaluation | Comparable versions and matched realized closes, documented MAE, holdout and issuance dates, and incomplete evaluation. | [Holdout comparison](forecast-evaluation-desktop.png) · [Awaiting realized closes](forecast-evaluation-awaiting-desktop.png) |
| FCST-05 · Uncertainty reporting | Lower and upper bounds in the chart and table, low confidence, missing calibration, and mobile interaction. | [Forecast uncertainty](forecast-uncertainty-desktop.png) · [Bounds unavailable](forecast-calibration-missing-desktop.png) · [Mobile uncertainty](forecast-uncertainty-mobile.png) |

Set `IIPA_M9_SCREENSHOTS=1` when running the
[Forecasting browser tests](../../../tests/e2e/forecasts.spec.ts) to regenerate
the captures.
