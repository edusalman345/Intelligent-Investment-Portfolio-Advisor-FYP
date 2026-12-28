# M3 through M6 evidence, 2026-12-28

Application commit 97be286 stacks on draft #9 at 39f7a36. The expected
251ad56 differs from the base only in handoff documents. The primary
checkout and all previous worktrees remain separate. No deployment,
persistent migration, official file processing or change to M7 through M12.

## What works

- M3 retains existing US/USD functionality. All official history features
  including latest trading date, price and volume await [custody approval](PSX_LOCAL_CUSTODY.md).
  No official counts or eligibility estimates were verified.
- ML-01, ML-04 and ML-05 have a reproducible offline English benchmark and
  static aggregate evidence on training and evaluation screens. No runtime
  sentiment inference on project summaries. ML-02 and ML-03 remain synthetic.
  Archive mode blocks synthetic activation, training and signal display.
  No independent anomaly, activity or directional labels were available.
- NEWS-01 through NEWS-05 use an opt-in [World Bank archive](NEWS_SOURCES.md)
  for source selection, scheduled and admin collection, title categories,
  stable project deduplication and source links. This covers development
  finance only. No live journalism, exchange filings or SBP statements.
- EVENT-01 through EVENT-05 detect approval assertions in attributed
  summaries, classify development finance, identify the World Bank, score
  evidence by rule and relate approvals within 30 calendar days. No asserted
  company match, measured impact, causal relationship or event accuracy.
  The live adapter returned 20 Pakistan projects dated 2022-06-07 through
  2024-12-12. The bounded sample cannot establish coverage or freshness.

## Model evidence

See [reproduction instructions](../services/analytics/README.md#academic-sentiment-benchmark)
and [fpb-v1 matrices and timings](../services/analytics/benchmark.json).
After exact deduplication, template grouping produced 1558 training, 229
validation and 472 test examples. Dates unavailable. Scores in percent.

| Model | Test accuracy | Macro precision | Macro recall | Macro F1 |
| --- | ---: | ---: | ---: | ---: |
| Majority | 63.56 | 21.19 | 33.33 | 25.91 |
| Count NB (validation selection) | 84.11 | 83.77 | 73.03 | 75.99 |
| TF-IDF logistic | 89.41 | 89.32 | 83.08 | 85.77 |

## Verification and recovery

On Windows with Node 24 and Python 3.13, npm ci --prefer-offline --no-audit,
npm run lint, typecheck, build and test passed (78 web, 41 API). npm audit
--audit-level=moderate showed zero findings. python tools/psx/check.py --app
passed fresh and repeat migration checks, 60 DB tests and 37 synthetic
checks. python -m unittest discover -s deploy/ec2/tests -p test_archive.py
passed 10. Analytics pytest -W error passed 13, Ruff check and format,
pip check, wheel and pip_audit --skip-editable passed after the local pip
update. Repeat training matched except duration. No private artifacts in Git.

The existing isolated browser harness ran npm run test:e2e on Chrome
against localhost with fresh disposable databases. Full run before final
mode guards passed 58 with the separate provider test skipped. After guards,
intelligence.spec.ts, news.spec.ts and events.spec.ts passed 10. With
IIPA_NEWS_MODE=world-bank-pk, world-bank.spec.ts passed one live smoke
including source link, event detail and aggregate model screens. Clusters
stopped. Hosted checks must be verified on the latest draft.

Independent agent review passed the benchmark and, after title-only category
and provenance corrections, the source, migration and event changes. Human
SQL and security review remain pending. Disable the archive by unsetting
the variable and restarting. Keep migration 009 and use a forward correction
for any schema defect. No production rollout or private recovery authorized.
