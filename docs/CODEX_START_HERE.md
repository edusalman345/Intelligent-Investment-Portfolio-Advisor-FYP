# Start here in a fresh Codex session

## Active checkpoint | Phase C.3 preparation

Read the [C.3 report](PSX_C3_PREPARATION.md). Official intake is locked.
Keep maintenance in the separate sibling worktree `.tmp/ci-maint`.

From the primary checkout enter `.tmp/psx-c1`. Read [AGENTS.md](../AGENTS.md),
[project context](../PROJECT_CONTEXT.md), the [PSX handoff](PSX_INTEGRATION_HANDOFF.md)
and [synthetic runbook](PSX_SYNTHETIC_FOUNDATION.md). Run `git worktree list`,
check each branch, HEAD, status and recent log, then compare `042ed02..HEAD`
and review staged, unstaged and untracked changes separately. Verify PR #6
and follow the handoff's review gate. Keep the primary checkout untouched.
Do not rerun source validation or connect to existing databases.

## Earlier PR #4 instructions for separately authorized frontend work

1. In the isolated `.tmp/frontend-foundation` worktree, read
   [AGENTS.md](../AGENTS.md), [PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md)
   and [FRONTEND_HANDOFF.md](FRONTEND_HANDOFF.md).
2. Run `git branch --show-current`, `git rev-parse HEAD`, `git status --short`
   and `git log -5 --oneline`. Check [draft PR #4](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4) for its head,
   base, and CI. Compare the recorded application checkpoint with current HEAD
   and inspect uncommitted changes separately.
3. The latest application checkpoint is the final university typography and UI QA.
   Review the [submission package](university-ui-submission/README.md) and
   [all-module coverage matrix](ui-evidence/ALL_MODULES_COVERAGE.md), then
   confirm the checkpoint in Git. Read only the approved PRD/TRD sections
   and source files relevant to the new task.
4. Continue from the existing implementation. Follow the security, worktree,
   review, and Git rules. Avoid broad rescans, repeated analysis, and unrelated
   changes.
5. The final frontend audit and submission package are the handoff checkpoint.
   Record any owner review changes before separately assigned backend integration.
   Keep the separate PSX/PKR checkout intact. Merging and deploying require explicit approval.
