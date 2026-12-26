# Phase C.1 — synthetic historical market data

This branch supports generated examples only. No official-data command, arbitrary input
path, API route, portfolio change, quote refresh, model or publication is enabled.
The two deterministic sample revisions are generated under a temporary directory
and checked against pinned SHA-256 digests before parsing. No real records, file
locations, credentials or workbook copies belong in Git, logs, CI artifacts or a
release. The private Phase A.1 reconciliation report remains the acceptance baseline
for a separately authorized phase. Its figures must never drive synthetic results.

[Current checkpoint and approval gates](PSX_INTEGRATION_HANDOFF.md)

## Current C.3 boundary

See [C.3 intake and provisioning](PSX_C3_PREPARATION.md). The current
migrations are 001, 002, 004 and 005. The synthetic harness uses a NOLOGIN
database custodian and separate temporary migrator. The C.1 descriptions
below record the original design. Official inputs remain disabled.

## C.2 scale exercise

After setup below, run `.venv/Scripts/python.exe tools/psx/check.py --scale`
from the task tree. Allow several GiB of temporary space for the isolated
cluster, WAL and generated pair. This opt-in test uses compressed generated
sheets with pinned digests. Compressor differences may cause rejection.
Use the tested runtime in the [scale report](PSX_SCALE_VALIDATION.md).
The normal CLI continues to accept only the two small synthetic revisions.
Scale measurements include a dry parse, committed COPY and verified repeat.
The simulated review maps one stock and both indices. Only the stock has
full candle semantics. The test switches display off, restores it and revokes
authorization before the runner disposes of its cluster.

## Run locally

Use Node 24, Python 3.13 and PostgreSQL 16+ with initdb and pg_ctl on PATH. Use a
non-root user with an isolated temporary directory. From the task worktree on Windows:

```powershell
npm.cmd ci
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r tools/psx/requirements.txt
.venv/Scripts/python.exe -m pip check
.venv/Scripts/python.exe tools/psx/importer.py inspect
.venv/Scripts/python.exe tools/psx/importer.py dry-run --revision 2
.venv/Scripts/python.exe tools/psx/check.py
.venv/Scripts/python.exe tools/psx/check.py --demo
.venv/Scripts/python.exe tools/psx/check.py --app
.venv/Scripts/python.exe -m unittest discover -s deploy/ec2/tests -p test_archive.py
```

On Linux use the virtual environment's bin/python. The CI job uses a fresh runner.
The harness clears inherited PG settings and application URLs, creates a new
SCRAM-authenticated loopback cluster on an ephemeral high port with a random
cluster token and unique databases ending in _test. It runs the existing Node
migrator twice and applies tools/psx/grants.sql only in the synthetic database.
The --app option runs npm run test:db against another new database. The harness
stops its own server and disposes of its temporary cluster on exit. Do not pass
existing connection strings or run the application migration/demo commands directly.
The runner waits up to 300 seconds for shutdown. If startup or shutdown fails
or the runner is killed, inspect its unique temporary cluster and process
identity before any manual shutdown or cleanup. Do not touch existing services.

## CLI lifecycle

The demo launches the CLI with only the role-specific test environment it needs.
Use check.py --demo to exercise a complete sequence. Do not configure permanent
logins or use the EC2 bootstrap role. Database modes require --confirm-synthetic.
The database name, cluster marker, host, port, session identity and controlled
login must agree. A wrong target fails before any application data operation.

| Mode | Effect |
| --- | --- |
| inspect | Verify generated pair, parse the four layouts and report hashes and sheet sizes. |
| dry-run | Compute classifications and duplicate counts without a database. |
| stage | COPY into a transaction-local temporary table and check row count. No persisted release. |
| import | Lock by versioned fingerprint, stage, preserve every row and verify the inactive release. |
| verify | Reparse the generated revision and compare its hashes, counts and stored reconciliation. |
| promote --target UUID | Materialize eligible canonical daily bars of an approved synthetic release. |
| activate --target UUID [--expected UUID] | Atomic compare-and-switch. Omit expected only when nothing is active. |
| rollback --expected UUID [--target UUID] | Restore an authorized retired version or leave zero active releases. |

Inspect through verify accept --revision 1 or 2. Review is a separate operation.
demo.py provisions inactive simulated assets as owner, then uses a reviewer session
to map only the synthetic pilot and benchmarks and supply explicit simulated evidence
and expiry. Review cannot be performed by the importer. The synthetic demonstration
does not constitute permission for academic use of official records.

## Migration and access model

Base 042ed02 includes the completed UI. The private-data exclusion matches draft
PR #5. C.1 originally included 001, 002 and 004. C.3 adds 005. The root checkout's
untracked 003 is deliberately absent. It changes USD-only checks and inserts active
pilot identities, which are unnecessary and unsafe for this isolated exercise.
004 has no dependency on 003. Reconcile proposed numbers for news, ML, events and
intraday data before adding them. Never edit an applied checksum. The normal migrator
discovers every numbered file, so never invoke it from an unfinished checkout.
No real-data rollout or migration on an existing database is approved.

[Migration 004](../database/migrations/004_psx_history.sql) creates five restricted tables.

| Relation | Identity, rules and responsibility |
| --- | --- |
| dataset_releases | Disabled MARKET source UUID and same-source run, unique version fingerprint, review evidence and expiry. Only one ACTIVE release. |
| dataset_files | Two file roles, same-release ingestion run, unique digest per release, sizes, counts and sheet manifest. Immutable. |
| instrument_resolutions | Verified inactive PSX/PKR stock or index mappings by exact source token, series and half-open session range. Unresolved rows retain no mapping. |
| semantic_reviews | Dated verified field meanings with evidence. Missing decision means unknown. Release lock serializes overlap checks. |
| historical_observations | Source file, worksheet and row key, exact values and cell metadata, quality flags, one selected row per resolved asset/session and optional unique canonical link. |

The source UUID is the release ID. Version strings live in the immutable file manifest
and feed the fingerprint. A changed file or policy is a new revision. Domains enforce
the existing 24,8 and 28,4 limits before rounding. Explicit dates encode daily bar
keys as UTC midnight without asserting that trades closed at that instant.
Reported index value is separate from volume. Unverified units remain private.
Canonical links enforce exact asset, source, interval, date, OHLCV, approval and
validity. No missing candle components are generated. No historical quote is inserted.

REGISTERED → LOADING → RECONCILED are transactional. A crash before commit rolls
back the attempt including the run. Retry with the same revision. A committed
fingerprint is reverified under the transaction lock. Duplicate keys are retained
and excluded from selection. Each review is append-only. APPROVED freezes the
permissions and mapping decisions. ACTIVE can move to RETIRED or REVOKED. Retired
versions can be reactivated while authorized. Revocation is terminal. Release
switches and revocations are serialized and audited. Revoke with the reviewer
operation psx_private.revoke_release. Expired or revoked releases disappear from
new reader statements. Already delivered results cannot be recalled.

The migration owner is separate from all four nonowner runtime roles. Explicit
[provisioning](../tools/psx/grants.sql) checks the synthetic cluster and fails closed
for unsafe ownership, memberships, privileges and bypass rights. Application and
importer logins must never own the schema or tables. The reviewer can inspect
restricted custody data and invoke review operations. The reader sees only the
security-barrier history view at READ COMMITTED. The importer has limited column
privileges and import functions. RLS on assets, sources, bars, quotes, runs and
issues excludes PSX history from ordinary nonowner access. Index or stock discovery,
provider initialization, valuation, export and refresh remain outside this phase.
Existing application deployments that use an owner connection are incompatible
with restricted use. Do not deploy this branch. The normal package allowlist can
include numbered schema SQL, but excludes the tools, provisioning script and data.

## Interpretation and tests

The parser rejects unknown layouts, unsafe ZIP relationships, DTDs, formulas and
unsupported structure. Stocks have close before high/low, indices have close after
high/low. Excel serials 1900/1904, numeric identifiers, absent cells, zero and
exceptional representations remain distinct. Priority is INVALID, INCOMPLETE,
RANGE_FAILURE, NONPOSITIVE, VALID. Quality flags overlap. For 14 generated rows
the tests expect 2 invalid, 2 incomplete, 1 range failure, 1 nonpositive and 8 valid,
with one exact repeat and one conflicting repeat. Duplicate tracking stores the first digest
directly and retains additional digests only for conflicting keys. Memory
still grows with distinct keys and representations.

A verified close may be displayed independently. The demo leaves the earlier open
unknown and requires an additional inactive-close decision for zero volume.
Candle promotion needs verified true OHLC and applicable volume semantics.
Index levels require independent review. Returns, risk, valuation and ML eligibility
remain false. No synthetic approval should be reused in another context.

Tests cover concurrent import, interrupted rollback, immutable rows, unrelated bar
links, overlapping decisions, unsafe grants, generic-role isolation, revocation,
expiry, stale reader snapshots, US compatibility and archive exclusions. CI runs
synthetic tests without uploading workbook artifacts. For local regression also run
npm run lint, npm run typecheck, npm test, npm run build and npm audit --audit-level=moderate.

## Next authorization boundary

Before any official processing, confirm storage, access, backup, retention,
demonstration and analytical rights. Resolve opening semantics, inactive closes,
range exceptions, adjustments, identifiers and benchmark conventions. Independently
approve a real-data input guard, reconcile the original hashes, per-sheet and
per-class totals, date and identity sets, duplicate counts and missingness/volume
cross-tab against the private Phase A.1 evidence. Reassess capacity for any
different source format or release count.
Obtain owner and specialist review before any persistent migration. For this phase
rollback is release deactivation or disposal of the new test cluster. No destructive
schema rollback or removal of original work is authorized.
