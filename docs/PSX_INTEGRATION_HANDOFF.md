# PSX integration handoff

**2026-12-26 | ACTION_REQUIRED | C.3 preparation only**

## Resume here

Use the [C.3 report and gates](PSX_C3_PREPARATION.md). Compare
`042ed02..HEAD` in `.tmp/psx-c1` and inspect local edits. Recheck
[draft #6](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/6)
and [independent maintenance #7](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/7).
The separate maintenance changes are absent from the historical branch.
Do not repeat scale tests unless changes invalidate the recorded measurements.
No persistent DB, official access, merge or deployment. Human approval remains open.

## Earlier C.1 and C.2 evidence

The [scale report](PSX_SCALE_VALIDATION.md) at `05d0afc` and the material
below predate additive 005. Use C.3 for current migration and role decisions.

## Repository snapshot before handoff edits

| Worktree | Branch | HEAD | Working tree |
| --- | --- | --- | --- |
| Primary | feature/p1-pakistan-market-foundation | 48dcfa3 | 16 modified, 6 untracked, nothing staged |
| .tmp/frontend-foundation | feature/frontend-foundation | 042ed02 | clean |
| .tmp/psx-c1 | feature/psx-historical-foundation | c7156a0 | clean |

Preserve primary checkout changes in management instructions, packages,
React, contracts, analytics configuration, API and tests. Untracked items
include editor settings, proposal, chart, detail page, PSX service and 003.
The ignored task-local `.tmp/PSX_LOCAL_CHECKPOINT.md` holds the exact inventory
and owner-authorized A.1 reconciliation references. Keep it local and preserve
this worktree. It will not follow a clone. If missing, consult the private
A.1 report. Never reconstruct it by opening the originals without approval.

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
  packages, CI, logs and artifacts. Confirm encryption and backup arrangements.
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
