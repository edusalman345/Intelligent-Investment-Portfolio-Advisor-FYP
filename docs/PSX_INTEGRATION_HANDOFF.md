# PSX integration handoff

## Current local pilot, 2026-12-29

Resume in .tmp/official on feature/official-psx-local, stacked on #11
at 9de3d35. Compare a3eaee7..HEAD and local edits. Read the
[academic handoff](PSX_ACADEMIC.md) and [local policy](PSX_LOCAL_CUSTODY.md).
Local-only tools support authorized intake and analysis. Keep all
private runtime evidence with the custodian. Respect earlier worktrees
and proposed 003. Verify draft CI and obtain human review before considering
merge. Confirm current rights before further use. No merge, deployment,
public distribution or M7-M9 work. Older intake gates below are historical.

## C.4 candidate | 2026-12-26 | Await owner approval

[Draft #8](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/8)
targets `docs/p1-final-preflight` at `48dcfa3`. Work only in `.tmp/psx-c4`
on `feature/psx-c4-integration`. The four source drafts remain separate.
Their heads below were verified unchanged with zero submitted reviews.

- `b19ad12` includes #5. `533503a` includes #4. `c55f84a` includes #7.
- `05d4890` includes #6 and matches all three uncommitted C.3 documents
  exactly. The sole conflict was PROJECT_CONTEXT.md. This follow-up restores
  maintenance evidence alongside the active handoff. No application edits
  beyond the four heads. The [npm](CI_NPM_AUDIT.md) and [analytics](CI_ANALYTICS.md)
  fixes match #7. Database, API, tools, deploy and workflows match #6.
- Only 001, 002, 004 and 005 are present. Keep 003 reserved and separate.
  The root private-data exclusion occurs once. Git ignore probes passed.
  Independent static code and security review passed in one round.
  Retain [C.2 scale results](PSX_SCALE_VALIDATION.md) since the importer
  and scale code are unchanged.

### Combined checks at 05d4890

Local Windows checks passed on `05d4890` with Node 24.22.1 and Python 3.13.

- `npm ci --prefer-offline`, `npm run lint`, `npm run typecheck`,
  `npm run test` (76 web and 33 API), `npm run build` and
  `npm audit --audit-level=moderate` (zero findings).
- `python tools/psx/check.py --app` passed fresh and repeat migrations,
  56 application DB tests and 36 synthetic tests. The disposable PostgreSQL
  cluster stopped successfully.
- `python -m unittest discover -s deploy/ec2/tests -p test_archive.py`
  passed 10 tests. `git diff --check 48dcfa3 HEAD` passed.
- [Hosted candidate CI](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/51983106507) covers both quality jobs, analytics, synthetic history and browser regression.

Use the draft's Checks tab for the latest documentation revision. Obtain
independent human SQL and security review and required repository reviews.
The owner must decide how to integrate the overlapping drafts before any
merge. No deployment or persistent changes. To abandon the candidate leave
it unmerged. Any later persistent rollout needs a backup and tested recovery
plan. Never edit applied SQL. Written rights and [C.3 gates](PSX_C3_PREPARATION.md)
still apply independently.

## C.3 source snapshot (before integration)

All four PRs were open drafts. All four orchestration checks passed.
Application results below apply to the linked commits.

| PR | Head branch | Commit | Target | P1 CI |
| --- | --- | --- | --- | --- |
| [#4](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4) | `feature/frontend-foundation` | [`042ed02`](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/commit/042ed02a9ac2b60a87eb1860bb6e4a969e9577ed) | `docs/p1-final-preflight` | [failure](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/50131022057) |
| [#5](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/5) | `chore/private-data-exclusion` | [`9ce5dbb`](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/commit/9ce5dbb4045f00b8d3fcf6e29410dfc07555f2e2) | `docs/p1-final-preflight` | [failure](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/51843806131) |
| [#6](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/6) | `feature/psx-historical-foundation` | [`3051611`](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/commit/30516118f5018e706742327ddc8cfdc3eda94861) | `feature/frontend-foundation` | [failure](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/51980812815) |
| [#7](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/7) | `chore/ci-dependency-remediation` | [`b101611`](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/commit/b101611dfea8f1774a27ba2d47828b43cfee509b) | `feature/frontend-foundation` | [success](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/51980281839) |

History #6 passed 36 synthetic, 10 archive and 56 database tests, plus
62 browser tests with one skip. Ubuntu audit failed with 16 findings,
Windows quality was cancelled during audit and analytics collection failed
on the OpenTelemetry deprecation. Independent agent review passed after
tightening column and function grants. See [C.3 decisions and provisioning](PSX_C3_PREPARATION.md)
and [C.2 measurements](PSX_SCALE_VALIDATION.md). Preserve the existing
scale evidence unless changes invalidate it.

Maintenance #7 passed Ubuntu and Windows with zero npm findings, strict
analytics tests and audit, database and browser regression. See the
[npm inventory](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/blob/b101611/docs/CI_NPM_AUDIT.md)
and [analytics report](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/blob/b101611/docs/CI_ANALYTICS.md).
Its fixes have not been integrated into #6.

Official mode stays locked. Do not open, hash, parse, copy or import official
workbooks, create extracts, use persistent databases or train models.
Written rights, custody controls and separate dry-run authorization in the
[C.3 gates](PSX_C3_PREPARATION.md) remain outstanding. Storage and import
require separate approval.

## Local worktrees

The primary checkout remains at `48dcfa3` with 16 modified and six untracked
entries including proposed 003. Leave all intact. The frontend and maintenance
worktrees were clean at the heads above. History has only the three local
checkpoint edits. Keep `.tmp/PSX_LOCAL_CHECKPOINT.md` ignored and private
inside the historical worktree. It does not follow a clone.

The earlier notes below predate 005. Use the C.3 report for current rules.

## Decisions carried forward

- **A.** Keep the approved 12 modules and 60 features. See the
  [coverage matrix](ui-evidence/ALL_MODULES_COVERAGE.md) and
  [frontend handoff](FRONTEND_HANDOFF.md). M1–M3 have functional paths.
  M4–M12 remain development previews with synthetic PSX/PKR examples.
  Subscription Plans is informational. Keep React/Vite, Express, PostgreSQL
  and future FastAPI analytics separate. M3 still uses US/USD Alpha Vantage
  end-of-day paths. Its 1,830-day bound cannot serve the full archive.
  Historical releases must never feed live refresh or portfolio valuation.
- **A.1.** Prior isolation review verified originals outside Git with owner
  and SYSTEM access. Keep local Git exclusions and PR #5 protections.
  No revalidation of ACLs or source bytes during this checkpoint. Exclude
  workbooks, extracts, secrets and private metadata from Git, Docker contexts,
  packages, CI, logs and artifacts. Apply [local custody](PSX_LOCAL_CUSTODY.md) and confirm backup arrangements.
- **B.** The previously approved read-only local development ledger check
  found 001 and 002 with matching checksums and no 003. This says nothing
  about other environments. No standing database authorization. Preserve
  proposed 003 unchanged. The runner discovers untracked SQL, so never
  run it in the primary checkout. Its currency and active seed changes
  require separate reconciliation before integration. Reserve 003 and
  coordinate future numbers. C.1 uses independent additive 004.
- **Application boundary.** Potential initial coverage is OGDC, PSO, LUCK,
  HBL, SYS, KSE-100 and KSE All Share, only after rights and eligibility
  checks. Preserve the full historical universe if permitted. Source codes
  do not establish permanent identity, listing status or tradability.

## Implementation and review

`da3ac62` carried the root ignore rule, `b11021a` added the foundation and
`c7156a0` fixed platform-dependent synthetic ZIP metadata after Linux CI.
[004](../database/migrations/004_psx_history.sql) retains the five-table
`psx_private` design. `dataset_releases` versions permissions, fingerprints
and lifecycle. `dataset_files` records source provenance.
`historical_observations` preserves original values and quality flags.
`instrument_resolutions` and `semantic_reviews` govern identity and meaning.
Keep strict canonical `public.market_price_bars` OHLC constraints. Verified
close display is independent of candle promotion. Unknown decisions fail
closed. Revocation and expiry block access. No financial or ML eligibility.

[Python importer](../tools/psx/importer.py) streams pinned generated XLSX only,
uses temporary PostgreSQL COPY staging and supports inspect, dry-run, stage,
import, verify, promote, activate and rollback. See the runbook for the
14-row acceptance breakdown, repeat/conflict handling, role separation,
transaction tests and release switching. The C.2 run measured digest tracking and
verified the reduced allocation strategy. No production grants or real-file input. Existing owner
connections are incompatible with the restricted runtime design.

SQL, parser, database-test and independent review agents finished. No active
assignments. Second review passed after grant/ownership restrictions, index
mapping checks, snapshot and lock fixes, runtime guards and importer access
limits. The ZIP fix followed that review. Human approval is outstanding.

## Evidence at c7156a079a94b6c6f3dc4493cda420d0213e858f

Local Node 24.22.1 lint, typecheck, build and 109 unit tests passed.
PostgreSQL 16.15 fresh/repeat migration checks, 56 application DB tests,
23 synthetic tests and 10 archive tests passed. Two-release demo rolled
back and disabled display. Both disposable server logs ended in shutdown.
No persistent DB migration. Local npm audit failed with 1 moderate, 5 high
and 2 critical findings.

[PR CI 51862020064](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/51862020064)
passed synthetic, archive and DB checks and browser tests (62 passed, one
skipped). Ubuntu audit failed with 1 moderate, 13 high and 2 critical.
Windows was cancelled. Analytics collection failed under warnings-as-errors
on an OpenTelemetry _logs deprecation. Track these inherited failures
separately. Orchestration passed (51862019809).

Open PR snapshot by head, with #1 the only non-draft. #6 targets #4's
branch. #4 (042ed02) and #5 (9ce5dbb, chore/private-data-exclusion) target
docs/p1-final-preflight. Both passed orchestration and failed P1 CI.
#3 (39db23f) passed both, #2 (0578525) showed orchestration success only,
and #1 (854a230) returned no runs. Recheck before relying on these results.

## Outstanding decisions

Obtain written rights for storage, processing, access, retention, backups,
demonstration, hosting, analytical and ML use, derived outputs, publication
and redistribution. Resolve historical opening-price meaning by period,
inactive closes, range exceptions, adjustments, identifier lifecycle and
index units/methodology. Never infer true opens from prior-close similarity.
No password requests, workbook access, real import, public exposure, UI/API
integration, CI bypass or deployment under this checkpoint.
