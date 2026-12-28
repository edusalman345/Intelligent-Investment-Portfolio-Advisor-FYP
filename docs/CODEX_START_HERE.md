# Start here in a fresh Codex session

## M4, M5 and M6 functional branch

Enter `.tmp/m456`. Read [AGENTS.md](../AGENTS.md), [context](../PROJECT_CONTEXT.md)
and the [functional handoff](M4_M5_M6_FUNCTIONAL.md). Check branch, status,
recent commits and `git diff --name-status 0832768 HEAD`. Verify latest PR
checks and reviews. Preserve the other worktrees and proposed 003. Keep the
official data, persistent database, merge and deployment gates closed.

## Earlier Phase C.4 approval gate

1. From the primary checkout enter `.tmp/psx-c4`. Read [AGENTS.md](../AGENTS.md),
   [project context](../PROJECT_CONTEXT.md) and the [handoff](PSX_INTEGRATION_HANDOFF.md).
2. Check `git worktree list`, `git branch --show-current`, `git status --short`,
   `git log -5 --oneline`, `git log 48dcfa3..HEAD --oneline` and
   `git diff --name-status 48dcfa3 HEAD`. Inspect local edits separately.
3. Verify draft #8, its current target, latest CI, reviews and owner decision.
   Preserve the four original worktrees, uncommitted C.3 documents, ignored
   checkpoint and proposed 003. Never run migrations in the primary checkout.
4. Stop pending authorization. See [C.3 gates](PSX_C3_PREPARATION.md).
   No official files, persistent DB access, merge or deployment.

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
