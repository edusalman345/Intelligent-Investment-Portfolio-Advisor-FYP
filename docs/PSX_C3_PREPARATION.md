# C.3 restricted historical intake preparation

2026-12-26 | Official processing locked. No persistent migrations authorized.

## Boundaries and evidence

Work began at `05d0afc` on [draft #6](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/6).
The [C.2 report](PSX_SCALE_VALIDATION.md) remains evidence for the existing
streamed parser, digest strategy and COPY transaction. It measured 583,928
synthetic rows, 65.552 s dry, 95.895 s import, 188.5 MiB Python peak and
349.9 MiB database after lifecycle. The paired dry runs saved 40.3% memory.
The 26 synthetic, 56 app DB, 10 archive and 62 browser passes with one
browser skip belong to that checkpoint. No scale rerun. The new rehearsal
buffers two bounded compressed files, uses a different approval boundary
and has no corresponding full-scale resource claim.

## Identity and migration decision

The current branch ledger is 001, 002, 004 and [005](../database/migrations/005_psx_lifecycle.sql).
No migration was edited or renumbered. The earlier development snapshot in
the handoff established only 001 and 002 at that time. No live ledger was
consulted. Never discover migrations by running from the unfinished checkout.

| Decision | Evidence or gate |
| --- | --- |
| Internal asset | A UUID with an inactive PSX/PKR stock or index identity. No pilot seeds are required. |
| Historical resolution | Reviewer maps the source series, exact identifier and half-open date range to a compatible inactive UUID. Preserve the 004 overlap and type checks. |
| Discovery | Reviewer explicitly approves one resolution with evidence while reconciled. Only the active unexpired release appears in the reader's discoverable view. A listing does not authorize prices. |
| Historical display | The history view uses opaque UUIDs and separately selected closes. Discovery is optional. Candles require further field decisions. |
| Portfolio eligibility | Closed. Guards reject PSX transactions, holdings and watchlist references even by UUID. Keep USD constraints. |
| Current provider | Closed. Reject quotes and ordinary bars. Only the approved historical release path can promote canonical bars. Keep PSX out of generic discovery and refresh. |

The imported ledger name and exact unused active draft metadata must match
before 005 deactivates legacy seeds. It preserves IDs and compatible inactive
mappings. It rejects conflicting active records, financial references, current
quotes and unrelated bars. If 003 widened currencies, supplemental USD checks
prevent silent conversion or continued PKR use. Stop on conflict and have a
specialist reconcile the source ledger and dependencies. Never edit the
ledger, delete rows, activate an identity or relax a constraint to force a pass.
A future separately approved live-market design needs a new migration.

Disposable PostgreSQL 16.15 matrix, Node 24.22.1, Python 3.13.13. The ignored
local `.tmp/c3matrix.py` used the actual Node migrator in isolated temporary
copies with the untracked proposal. It checked repeat ledger timestamps,
checksums, UUIDs, restricted reads and rollback. It is intentionally outside
the release and depends on the local proposed file.

| Scenario | Verified result |
| --- | --- |
| Fresh 001/002/004/005 and repeat | Normal harness passed. |
| 003 before 004, then 005 | Six inactive identities retained their IDs. KSE100 mapping succeeded. |
| 004 then 003 then 005 | Same restricted outcome. |
| Already inactive KSE100 before 003 and 005 | Existing UUID survived. Remaining draft seeds became inactive. |
| 003 after 005 | Rejected before conflict skipping. Ledger and currency policy unchanged. |
| Existing quote or changed active seed metadata | Two separate runs rejected 005 and retained all prior rows and ledger entries. |

## Safe rehearsal and reconciliation

Use the [setup instructions](PSX_SYNTHETIC_FOUNDATION.md) in the task tree.
Run `.venv/Scripts/python.exe tools/psx/intake.py dry-run synthetic`.
This is the complete argument list. No path, manifest, real mode, confirmation
switch or persistent import is accepted. Clear database environment settings
in the rehearsal process. Production mode or database variables cause refusal.

[The intake module](../tools/psx/intake.py) constructs an expiring synthetic
approval in memory for a new temporary root, exact filename and role pairs,
pinned SHA-256 values, purpose and simulation reference. It rejects extra
entries, nonregular files, reparse points, linked files, duplicate roles
and changes to approved paths. It checks file identity and size, verifies
both digests and parses the authenticated bytes. Maximum compressed size
is 64 MiB per file. No second parse-time path open is required. The
[parser](../tools/psx/workbook.py) enforces worksheet order and exact
case-sensitive headers in HEADERS, distinct stock and index OHLC order,
relationship and expansion limits and forbidden XML or formulas.
Support for the actual files remains unverified.

The output contains counts only. The 14-row rehearsal independently
returned 12 stock rows, two indices, seven stock codes, four dates and
one repeated stock key. Stock and index sessions intentionally differ.
The normal candidate classification counts, exact and conflicting repeats
and stock class by volume are derived from rows. A successful rehearsal
is not an official reconciliation. No normalization, real file capture,
source-field review, publication or database authorization follows.

### Conditions before any official dry run

Apply the [local academic storage policy](PSX_LOCAL_CUSTODY.md) to all steps below.

1. Obtain written owner authorization specifically for local read, checksum,
   parsing, memory and temporary handling, aggregate reporting and retention.
   Resolve permitted users, applicable grant conditions, backups, disposal and incident response.
   Review processing rights independently of storage, demonstration, publishing,
   downstream analysis and ML rights.
2. Obtain human security and database review. Confirm the private custody
   directory ACLs, restricted storage, excluded logs and non-synced temp area.
   Exclude other writers. Require OS-specific safe file handles and path
   containment review before enabling any external root.
3. In a separate reviewed change introduce an independent, authenticated
   permission source with expiry and revocation checks. Bind actor, scope,
   private absolute root, the two owner-specified basenames and roles,
   trusted hashes, parser policy and private A.1 acceptance profile.
   Never derive trusted hashes from the files being accepted. No official
   manifest loader or authorization issuer is installed by C.3.
4. Authorize only a database-free dry run. Compare the independently measured
   file, worksheet, structural, duplicate-key, identifier and session counts,
   aligned date sets and missingness/volume cross-tab against the private
   checkpoint and A.1 report. Require exact reconciliation including zero
   duplicate stock keys. Stop on any discrepancy, access change or unsupported
   layout. Do not put private hashes, paths, samples or source metadata in Git.
5. Require separate approval, backup rehearsal and privilege review before
   any storage, COPY, review, promotion or display. No dry-run flag grants
   those capabilities.

## Restricted local database procedure for a future approval

This is a design for a separately authorized installation. The executable
[check harness](../tools/psx/check.py) and [grants](../tools/psx/grants.sql)
are restricted to fresh synthetic clusters. Never point them at an existing
database or remove the cluster guard.

1. Prepare a dedicated local cluster and separate history database on restricted local
   storage, with OS access limited to the custodian and service identity.
   Include data, WAL, logs, spill space, temporary directories and backups.
   Disable cloud sync and automatic collection of query text, parameters,
   filenames, credentials or workbook content. Establish capacity and quotas.
2. Restrict listeners to loopback or a private local socket. Allow only the
   named database/login combinations in the host access rules using SCRAM
   or approved local peer authentication. Reject all other connections.
   Use a separate administrative session to establish a NOLOGIN database
   custodian. Revoke PUBLIC database privileges and public schema creation.
   Revoke default PUBLIC execution for private routines. No application,
   importer, reviewer or reader owns objects or has superuser, role creation,
   database creation, replication, bypass-RLS or cross-role membership.
3. Verify the current ledger, prior checksums, dependencies and recovery point.
   Use an ephemeral non-superuser migrator with temporary database and schema
   creation rights. Run the reviewed migrator twice, verify the exact ledger,
   then revoke creation/connect rights and disable login and credentials.
   Keep the resulting object owner inaccessible to runtime roles. Do not use
   the bootstrap administrator for service or migration traffic.
4. Give each runtime a dedicated NOINHERIT login with one explicit group
   and separate random credentials supplied by the OS secret facility.
   Grant CONNECT per login, TEMP only to the importer group. Rotate on
   expiration, staff changes and suspected disclosure. Never use shared
   connection strings or checked-in configuration.
5. Grant importer only staging, input insert columns, reconciliation reads
   and start/reconcile routines. Reviewer alone can inspect custody rows,
   resolve identities, record semantics, approve discovery and control release
   transitions. Reader gets only the history, discoverable and derived archive views under
   READ COMMITTED. Deny the ordinary app access to the dedicated database
   by default. The test app intentionally connects with broad public DML
   to prove RLS denies PSX assets, sources, quotes, bars, runs and issues.
   Verify all policies, ownership, function grants and effective memberships.
6. Require a separate simulated authorization expiry and revocation drill.
   Revoke the release, block new connections, terminate affected sessions
   under the incident plan and rotate credentials if compromised. Already
   delivered results cannot be recalled. Preserve a restricted audit trail.
7. Before an approved change, take a restricted consistent backup only if
   the license permits it. Record retention, protected keys, deletion date,
   recovery objectives and restore-test results. Restore into an isolated
   approved target with network and reader access disabled. Verify ledger,
   roles, counts, hashes and current revocations before reopening. Never
   reactivate an expired or revoked release from an old backup. Without an
   approved recovery plan, do not provision storage.
8. On interruption roll back the transaction and verify no orphaned run.
   Retry by fingerprint. For a bad release switch to an authorized retired
   version or disable display. For a failed migration stop, preserve evidence
   and use a reviewed forward correction or authorized restore. No automatic
   destructive migration rollback.

## Pilot review queue

Keep OGDC, PSO, LUCK, HBL and SYS as candidate symbols only. Review each
source code by effective interval with listing history, identity changes,
instrument class and corporate-action evidence. Do not extrapolate ordinary
equity status to the full universe. Review KSE100 and KSEALL separately
for methodology, level units, rebasing and volume/value definitions.

Record reviewer, evidence reference, series, dates, scope and outcome for
each decision. Require verified closing semantics before display, including
an explicit inactive-close decision when applicable. Missing OHLC does not
establish inactivity. Do not treat earlier OPEN_PRICE as first trade.
Require true open, high, low, close and applicable volume semantics and
strict numeric validation for candles. Keep adjustments, returns, valuation,
risk and ML ineligible. Unresolved evidence stays private. No real decision
was made.

## Validation and integration

Local `python tools/psx/check.py --app` passed 56 application and 36
synthetic tests. After tightening the grants allowlist, `python tools/psx/check.py`
passed all 36 again. Archive tests passed 10. Independent review identified
excess pre-existing column and function grants. Added negative tests and
explicit allowlists, then passed re-review. No persistent environment tested.

Keep [maintenance PR #7](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/7)
separate. Review the private-data exclusion in #5, coordinate the shared
frontend base #4 and land the maintenance fixes on that base after approval.
Then reconcile #6 against the approved updated base, preserving the exclusion
and both handoffs. Require fresh combined CI and human specialist review
before any approved merge. Deployment and official access remain separate.
