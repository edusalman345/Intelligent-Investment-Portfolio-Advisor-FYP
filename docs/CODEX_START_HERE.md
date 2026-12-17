# Start here in a fresh Codex session

1. In the isolated `.tmp/frontend-foundation` worktree, read
   [AGENTS.md](../AGENTS.md), [PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md)
   and [FRONTEND_HANDOFF.md](FRONTEND_HANDOFF.md).
2. Run `git branch --show-current`, `git rev-parse HEAD`, `git status --short`
   and `git log -5 --oneline`. Check [draft PR #4](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/pull/4) for its head,
   base, and CI. Compare the recorded application checkpoint with current HEAD
   and inspect uncommitted changes separately.
3. The latest recorded preview is M12 Intelligent Alerts Assistant. Review the
   [M12 screenshot coverage matrix](ui-evidence/m12-alerts/README.md), then
   confirm the checkpoint in Git. Read only the approved PRD/TRD sections
   and source files relevant to the new task.
4. Continue from the existing implementation. Follow the security, worktree,
   review, and Git rules. Avoid broad rescans, repeated analysis, and unrelated
   changes.
5. All 12 modules have frontend design coverage, subject to final audit. Begin
   University UI/UX Documentation and Final Frontend QA when assigned. Keep the
   separate PSX/PKR checkout intact. Merging and deploying require explicit approval.
