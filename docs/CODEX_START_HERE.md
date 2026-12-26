# Start here in a fresh Codex session

## Active checkpoint | After C.3 preparation

1. From the primary checkout enter `.tmp/psx-c1`. Read [AGENTS.md](../AGENTS.md),
   [project context](../PROJECT_CONTEXT.md) and the [PSX handoff](PSX_INTEGRATION_HANDOFF.md).
2. Run `git worktree list`, `git branch --show-current`, `git status --short`
   and `git log -5 --oneline`. Compare `042ed02..HEAD` and inspect staged,
   unstaged and untracked work separately. Expect history HEAD `3051611`
   and three intentional uncommitted checkpoint documents. Preserve them.
3. Verify draft PRs #4 through #7, targets, reviews and CI at their current
   heads. Maintenance lives in sibling `.tmp/ci-maint` at `b101611`.
   Preserve the frontend and primary worktrees, proposed 003 and ignored
   private checkpoint. Never run the migrator in the primary checkout.
4. Resume only the next authorized integration task in the handoff. Consult
   [C.3 gates](PSX_C3_PREPARATION.md) before any new data work. No official
   file inspection, persistent DB access, automatic integration or deployment.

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
