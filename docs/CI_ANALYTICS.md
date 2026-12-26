# Analytics CI remediation

Verified locally on 2026-12-26 from the frontend integration base `042ed02`.
Changes are limited to two pins in the [analytics manifest](../services/analytics/pyproject.toml).

## Import compatibility

[The failed hosted job](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/51922465991/job/160532742096)
and a local Python 3.13 reproduction stopped during collection of
`tests/test_health.py`. Direct runtime dependency FastAPI 0.143.0 imports
`opentelemetry._logs` through its telemetry module. Transitive dependency
`opentelemetry-api` deprecates that module from 1.46.0. The existing
warnings-as-errors setting correctly surfaced this before any tests ran.

Pinned [FastAPI 0.165.2](https://pypi.org/project/fastapi/0.165.2/).
Comparing the digest-verified PyPI wheels for 0.165.1 and 0.165.2 showed
the latter supports `opentelemetry.logs`. This keeps OpenTelemetry current
and avoids warning filters. The resolved environment uses
`opentelemetry-api` 1.46.2 and Starlette 1.11.2. The health service still
exposes the same GET routes, JSON fields, response headers and OpenAPI
paths. No analytics endpoint, database, secret, or telemetry exporter
configuration was added.

## Development dependency audit

After collection was fixed, pip-audit reported 30 advisories for the
direct development-only dependency `ifms-analytics[dev] -> filelock==4.2.1`.
The runtime dependencies exclude this pin. The [PyPI advisory inventory](https://pypi.org/pypi/filelock/4.2.1/json)
below gives the reported fixes. Pinning [filelock 4.3.0](https://pypi.org/project/filelock/4.3.0/)
covers all findings, supports Python 3.13 and passed the tooling checks.
No individual advisory was excluded. These are package audit matches and
do not establish that this service uses each affected feature.

| Advisory | Reported fix |
| --- | --- |
| [CVE-2026-144333](https://osv.dev/vulnerability/GHSA-f65c-c2qh-wf3m) | 4.3.0 |
| [CVE-2026-144334](https://osv.dev/vulnerability/GHSA-fmp2-7mgr-gp5h) | 4.3.0 |
| [CVE-2026-144335](https://osv.dev/vulnerability/GHSA-cx2x-xp53-fq3w) | 4.3.0 |
| [CVE-2026-144336](https://osv.dev/vulnerability/GHSA-qg3h-xpfc-449f) | 4.3.0 |
| [CVE-2026-144338](https://osv.dev/vulnerability/GHSA-5qxg-3g64-7g62) | 4.3.0 |
| [CVE-2026-144339](https://osv.dev/vulnerability/GHSA-57mc-wxv7-332q) | 4.3.0 |
| [CVE-2026-144340](https://osv.dev/vulnerability/GHSA-c7vg-7rqj-fjhq) | 4.3.0 |
| [CVE-2026-144342](https://osv.dev/vulnerability/GHSA-jcqr-c9r9-vgjh) | 4.3.0 |
| [CVE-2026-144349](https://osv.dev/vulnerability/GHSA-jcf5-mpj4-xfg8) | 4.3.0 |
| [CVE-2026-144350](https://osv.dev/vulnerability/GHSA-gvhc-qmqx-22pq) | 4.3.0 |
| [CVE-2026-144351](https://osv.dev/vulnerability/GHSA-69rv-9gxw-r2jh) | 4.3.0 |
| [CVE-2026-144352](https://osv.dev/vulnerability/GHSA-v72p-9mx4-gh3c) | 4.3.0 |
| [CVE-2026-144353](https://osv.dev/vulnerability/GHSA-hjx8-83j4-9x3q) | 4.3.0 |
| [CVE-2026-144381](https://osv.dev/vulnerability/GHSA-gqj6-5294-r46r) | 4.3.0 |
| [CVE-2026-144382](https://osv.dev/vulnerability/GHSA-7mx6-8qvh-pvc4) | 4.3.0 |
| [CVE-2026-144383](https://osv.dev/vulnerability/GHSA-8gxc-gmm5-cjc4) | 4.3.0 |
| [CVE-2026-144384](https://osv.dev/vulnerability/GHSA-h4mc-mqxc-5vrm) | 4.3.0 |
| [CVE-2026-144385](https://osv.dev/vulnerability/GHSA-vggp-mrgc-7g8j) | 4.3.0 |
| [CVE-2026-144386](https://osv.dev/vulnerability/GHSA-x3f4-g3q6-f985) | 4.3.0 |
| [CVE-2026-144387](https://osv.dev/vulnerability/GHSA-j77v-qg7h-37qr) | 4.3.0 |
| [CVE-2026-144388](https://osv.dev/vulnerability/GHSA-8f2v-28m2-26xx) | 4.3.0 |
| [CVE-2026-144389](https://osv.dev/vulnerability/GHSA-6hxh-7x44-pwfg) | 4.3.0 |
| [CVE-2026-144391](https://osv.dev/vulnerability/GHSA-q5j8-xrw5-8mhf) | 4.3.0 |
| [CVE-2026-144392](https://osv.dev/vulnerability/GHSA-f37p-fqrx-f498) | 4.3.0 |
| [CVE-2026-144393](https://osv.dev/vulnerability/GHSA-jw9g-h6rh-jp8v) | 4.3.0 |
| [CVE-2026-144394](https://osv.dev/vulnerability/GHSA-fff3-xpx8-wvvv) | 4.3.0 |
| [CVE-2026-144395](https://osv.dev/vulnerability/GHSA-22wc-j8c9-7gxg) | 4.3.0 |
| [CVE-2026-144403](https://osv.dev/vulnerability/GHSA-6w8w-m5rc-xhvp) | 4.3.0 |
| [CVE-2026-144404](https://osv.dev/vulnerability/GHSA-qhq2-c99f-cqjv) | 4.3.0 |
| [CVE-2026-144405](https://osv.dev/vulnerability/GHSA-386w-3w6q-9c53) | 4.2.12 |

## Regression checks

From `services/analytics` in an isolated Python 3.13.13 virtual environment
on Windows, the following workflow commands passed.

```sh
python -m pip install --upgrade pip==26.2.1
python -m pip install -e '.[dev]'
python -m pytest -W error
python -m ruff check --no-cache .
python -m ruff format --no-cache --check .
python -m pip check
python -m pip_audit --skip-editable --progress-spinner off
python -m pip wheel --no-cache-dir --no-deps --wheel-dir dist .
```

All five tests passed. Ruff checked four files for formatting, pip found
no broken requirements, and the wheel built. The vulnerability audit
reported zero known findings and skipped only the editable local package
as configured in CI. The default local audit cache emitted a read warning.
A second audit using a new isolated cache also passed, without the warning.
