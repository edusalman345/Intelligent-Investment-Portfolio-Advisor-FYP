# Start here in a fresh Codex session

Use .tmp/academic and read [current context](../PROJECT_CONTEXT.md),
[archive handoff](PSX_ACADEMIC.md) and [local custody](PSX_LOCAL_CUSTODY.md).
Compare b3a4350..HEAD and inspect local edits. No official file access
until remaining approvals are verified. No merge, deployment or M7-M9.

## Historical draft 9 instructions

1. From the primary checkout enter `.tmp/m456`. Read [AGENTS.md](../AGENTS.md),
   [project context](../PROJECT_CONTEXT.md) and the [M4-M6 handoff](M4_M5_M6_FUNCTIONAL.md).
2. Run `git worktree list`, `git branch --show-current`, `git status --short`
   and `git log -5 --oneline`. Compare `git log 251ad56..HEAD --oneline` and
   `git diff --name-status 251ad56 HEAD`. Expect a documentation checkpoint
   after the verified application revision. Check staged and unstaged changes
   separately. Preserve every worktree and all unfinished changes.
3. Verify [draft #9](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/9), its head, checks, reviews and target
   `feature/psx-c4-integration` (PR #8 at `0832768` when verified).
   Refer to the [CI record](M4_M5_M6_FUNCTIONAL.md#verification).
4. Next task, once authorized, is functional implementation of M7 Impact
   Relevance, M8 Portfolio Risk Analysis and M9 Forecasting. Confirm the
   approved base, use a new task branch and follow repository preflight.
   Review the [feature inventory](../apps/web/src/foundation/modules.ts),
   [PRD](../IFMS_PRD_v1.0.docx), [TRD](../IFMS_TRD_v1.0.docx) and
   [frontend handoff](FRONTEND_HANDOFF.md). Keep M10-M12 gated.
5. Preserve the original 003, C.3 edits and ignored private checkpoint.
   Never migrate the primary checkout. Use disposable databases and synthetic
   inputs only. Keep ownership, exact ledger arithmetic, session, Origin,
   CSRF and [PSX safeguards](PSX_INTEGRATION_HANDOFF.md) intact.
   No official access, persistent database use, merge or deployment.
