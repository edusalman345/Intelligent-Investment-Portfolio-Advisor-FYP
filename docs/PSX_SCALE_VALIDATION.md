# Phase C.2 synthetic scale and integration report

2026-12-26 | **ACTION_REQUIRED** for further integration or release.

## Recovery and scope

The task worktree matched `feature/psx-historical-foundation` at
`c7156a079a94b6c6f3dc4493cda420d0213e858f`. The target of
[draft PR #6](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/6)
was `feature/frontend-foundation` at `042ed02`. PRs #4 and #5 were open
drafts at `042ed02` and `9ce5dbb`. The primary checkout at `48dcfa3` had
16 modified and six untracked entries. The frontend checkout was clean.
Preserved the four pending checkpoint documents, including the new
[handoff](PSX_INTEGRATION_HANDOFF.md). The private checkpoint stays ignored.

At intake PR #6 had no comments, review submissions or review threads.
The pinned fixture fix, import reconciliation, restricted access and
release lifecycle met the C.1 criteria for isolated synthetic work.
Human approval remains outstanding. The [previous CI evidence](PSX_INTEGRATION_HANDOFF.md)
still applies to unchanged application code. No deployment or migration
against existing databases occurred.

## Generated inventory

[Generator](../tools/psx/scale_data.py) and [acceptance runner](../tools/psx/scale.py)
use newly created temporary files. Worksheet names are layout identifiers.
The artificial weekday sequence starts on 2025-01-06 and ignores exchange
holidays. One continuous stock and rotating cohorts span 2,067 invented
stock codes and 1,255 sessions. Prices and volumes come from arithmetic
on the slot, code and session. No official records or source files were used.

| Layout | Observations |
| --- | ---: |
| Stock, 2021-2024 headers | 290,654 |
| Stock, 2025-2026 headers | 290,764 |
| KSE100 layout | 1,255 |
| KSEALL layout | 1,255 |
| Total | 583,928 |

The generated XLSX files measured 19,148,436 and 95,006 bytes. Repeated
generation matched pinned SHA-256 values. Python 3.13.13 used zlib 1.3.1.
Different deflate implementations may fail the digest guard. The small
fixtures retain their original uncompressed hashes and the CLI rejects
external paths. The scale run remains opt-in.

| Exclusive class | Count |
| --- | ---: |
| Valid | 478,508 |
| Incomplete | 42,670 |
| Range failure | 60,240 |
| Nonpositive | 1,255 |
| Invalid | 1,255 |

Overlapping flags included 41,415 zero volumes and 3,765 incomplete rows
with positive volume. Each session included one original observation,
an identical repeat and a conflicting close for a single rotating key.
That yielded 1,255 exact and 1,255 conflicting repeats.

## Measurements

Windows, Node 24.22.1, PostgreSQL 16.15, Python 3.13.13. One fresh
loopback cluster per run with the normal durability settings. Times use
a monotonic clock. The process high-water mark includes the Python
interpreter, generation and previous phases. It excludes PostgreSQL,
the parent harness and OS cache. Generation and cluster startup are
outside the timed parse and import.

With the original digest sets, dry parse took 67.588 s and peaked at
326,873,088 bytes. A one-element set measured 216 bytes, allocated for
each of 581,418 distinct keys. The importer now stores one digest per key
and allocates an additional set only on conflict. The same-volume optimized
dry run took 60.966 s at 195,162,112 bytes (40.3% lower peak). Both matched
the full inventory. Memory remains linear. The preliminary imports took
152.440 and 170.964 s respectively under overlapping disk load. No speedup
claim follows from these runs.

The first run passed the data assertions but failed teardown. The original
60-second pg_ctl wait elapsed, temporary cleanup raced the shutdown
checkpoint and PostgreSQL reported a missing file during fsync. Verified
the disposable server stopped and removed its empty cluster directory and
log. The optimized run stopped cleanly. The corrected harness waits up to
300 seconds and cleans up only after confirmed shutdown. A failed start
or stop leaves its unique folder for inspection. No durability controls or
application checks changed.

Final run on the system temporary volume at `07540db` passed and stopped
cleanly. The import includes parsing again, staging, duplicate tagging,
persistence, reconciliation, verification and commit.

| Operation | Seconds | Rows/s | Peak process bytes |
| --- | ---: | ---: | ---: |
| Dry parse | 65.552 | 8,907.8 | 194,957,312 |
| COPY import | 95.895 | 6,089.2 | 197,685,248 |
| Idempotent repeat | 50.599 | 11,540.4 | 197,685,248 |

Review took 2.158 s, promotion 8.715 s and activation 0.210 s. For the
restricted reader, ten timed ordered SYN1 fetches after one warm-up
included local client transfer and decoding. Median and maximum were
0.647 and 0.767 ms for 30 sessions, 5.824 and 6.337 ms for all 1,255.
These measure a three-instrument reviewed subset, without cold-cache
or multi-user load.

| Snapshot in bytes | Whole database | Observation table including TOAST | Observation indexes | Cumulative WAL |
| --- | ---: | ---: | ---: | ---: |
| Before | 9,640,983 | 8,192 | 40,960 | 0 |
| Committed | 363,346,967 | 256,008,192 | 97,501,184 | 478,079,384 |
| After lifecycle | 366,885,911 | 258,449,408 | 97,992,704 | 485,259,872 |

The database size includes table and index allocations. WAL is the
cluster-wide insert LSN difference from the pre-import sample, including
background activity. Retained WAL and peak temporary disk space were
not measured.

A repeated import reparsed and verified the same release ID and counts,
with exactly one release, two files and 583,928 observations. Review mapped
SYN1 and both synthetic indices. Promotion linked 1,255 stock bars. The
reader saw zero rows before activation and 3,765 after. The generic app
saw zero linked bars. Rollback to no release, restoration and revocation
produced 0, 3,765 and 0 rows. Index closes remained display-only. No
financial, risk or training entitlement was granted.

## Migration compatibility

The normal harness ran 001, 002 and 004 twice. In three additional fresh
PostgreSQL 16.15 clusters, isolated temporary copies of the existing Node
migrator and SQL exercised the following sequences. The local-only harnesses
were `.venv/Scripts/python.exe -u .tmp/matrix.py` and
`.venv/Scripts/python.exe -u .tmp/matrix_overlap.py`. They are excluded from
Git because 003 is a separate checkout's untracked proposal.

| Sequence | Outcome |
| --- | --- |
| 001, 002, proposed 003, 004 and repeats | Stable checksums and timestamps. Synthetic import passed. |
| 001, 002, 004 and repeat, then 003 and repeat | The migrator accepted late 003. Same stable ledger and import result. |
| 001, 002, 004, synthetic activation, then 003 and repeat | Five active stocks inserted. Existing inactive KSE100 UUID preserved by conflict skipping. All five reader rows unchanged. Rollback succeeded. |

In the first two cases the owner saw six active PSX assets, the generic
role saw zero, and the reviewer could map none of the active seeds.
003 expands both currency checks to USD/PKR. Application tests on the
current branch expect the 001/002/004 ledger. SQL coexistence therefore
does not establish application compatibility. Resolve seed identity,
active status, currencies and migration ordering before combining work.
The original proposed 003 remained untracked with its digest unchanged.

## Recovery, security and regression

The [disconnect test](../tools/psx/test_recovery.py) held a transaction
after COPY, persistence and verification. A second importer requesting the
same fingerprint hit its 250 ms lock timeout. Closing the first connection
without commit released the lock. No abandoned source, ingestion run,
release, file or observation remained. Retry verified a fresh release.
The existing three-client test also verified one shared result. These
faults used the 14-row fixture and the same transaction functions as scale.

The restricted role tests exercised reader and importer denials, ownership
and unsafe grants, private RLS boundaries on generic market relations,
preservation of USD bars, immutable canonical links, absent quotes,
overlapping decisions, stale snapshots and release switching. A one-second
authorization expired while still ACTIVE, hiding rows and preventing
reactivation. This tests database visibility on subsequent statements.
An application owner connection remains incompatible with this design.

Commands from the [runbook](PSX_SYNTHETIC_FOUNDATION.md), with
`.venv/Scripts/python.exe` as Python, Node 24.22.1 and PostgreSQL 16.15
unless specified. All servers were freshly initialized and stopped.

| Command | Result |
| --- | --- |
| `python -m pip check` | Passed. |
| `python tools/psx/check.py --app` | 56/56 app and 24 synthetic passed on PG 18.6 during development. Under concurrent disk load on PG 16, 47 passed and nine hit statement timeouts. With system temp on a separate volume, 56/56 app and 25 synthetic passed on PG 16. No app timeouts were changed. |
| `python tools/psx/check.py` | Final 26/26 passed including the shutdown regression, PostgreSQL 16.15. |
| `python -m unittest discover -s deploy/ec2/tests -p test_archive.py` | 10/10 passed. |
| `python tools/psx/check.py --scale` | See measurements and shutdown correction above. |
| `git diff --cached --check` | Passed. Relative document links checked locally. |

Retained at `c7156a0` for unchanged application code: Node 24
`npm run lint`, `npm run typecheck`, `npm test` (109) and `npm run build`
passed. Hosted browser suite 62 passed, one fixture-mode skip.
No local rerun of browser, frontend, analytics or npm audit in C.2.
No staging, real-provider or production checks.

Independent agent review passed the Python changes and security boundary.
A second pass checked all 729 six-row sequences of three representations
for the duplicate change. This review does not satisfy human approval.

## Release gate

[Hosted checks for the current draft](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/6/checks)
must be matched to the latest head. At recovery, [P1 CI](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/51862020064)
failed Ubuntu npm audit and analytics collection on the OpenTelemetry
deprecation. Windows quality was cancelled. Synthetic history, database,
browser and separate orchestration checks passed. These inherited maintenance
issues remain open. No check was weakened.

No app routes, authentication, ledger, UI, grants, migrations or CI definitions
changed in C.2. Recovery is disposal of the isolated cluster or switching off
the synthetic release. No persistent rollout is authorized. Obtain human SQL,
security and owner review, reconcile 003 and address CI separately. Resolve
written storage, processing, retention, backup, display and derivative-use
rights plus the outstanding semantic decisions in the handoff before
considering official inputs. Stop before C.3.
