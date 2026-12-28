# C.3 restricted historical intake preparation

2026-12-26 | Historical checkpoint. See the revised local conditions below.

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

Owner revision 2026-12-29. For restricted local academic development use
the [local custody policy](PSX_LOCAL_CUSTODY.md). It supersedes earlier
project-only intake requirements. PSX terms, repository protections,
independent review of critical changes and merge gates remain binding.

1. The owner's written request authorizes local processing for this FYP.
   Run explicitly under the local custodian account. Stop if permission is
   withdrawn, a grant limit applies or files or access conditions change.
   No external authorization service, enterprise approval chain or separate
   human sign-off is required for this local run. No human review is implied.
2. Check local directory and file access, exclude sync, links and unrelated
   writers, and compare bounded in-memory snapshots with the previously
   recorded private checksums. Reconcile counts, dates, flags, duplicates
   and missingness against the independent checkpoint before COPY.
3. Use a new restricted loopback cluster and separate database. Test recovery
   with generated inputs before storing data. Preserve the original files
   for replay where permitted. Recheck reconciliation and idempotency.
4. Limit display to reviewed historical fields and local authorized access.
   Limit analysis to explicitly supported, observed fields and intervals.
   Never infer adjusted prices, causal impact, live quotes or trading status.
   Do not distribute data or include private evidence in Git or CI.

## Restricted local database procedure for a future approval

Use the existing migrator twice, an isolated database owner, a read-only
reader and separate import and review roles. Restrict connections to named
accounts on loopback with SCRAM. Disable migration access after setup.
The ordinary application cannot access private tables. Keep credentials,
temporary files, logs and any recovery material local and restricted.
Rebuild into a new database from the authenticated pair after a failure,
compare totals and provenance before reopening, and keep the original
database intact. Revoke access and stop processing on withdrawal. Respect
any applicable expiry, retention and deletion obligations. The existing
synthetic harness remains disposable only.

## Pilot review queue

The [local history code](PSX_ACADEMIC.md) targets OGDC only. Keep PSO, LUCK, HBL and SYS as candidates. Review each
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
and risk ineligible. Permit descriptive close and volume analysis only after field review. Unresolved evidence stays private. Review further instruments separately.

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
