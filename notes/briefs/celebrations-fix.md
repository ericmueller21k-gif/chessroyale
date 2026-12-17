# Brief: fix the boss-lane review's findings on one celebrations PR (Dec 17)

You are a fresh helper for the HunChess director (boss lane). One PR, one branch. Read in order:
1. `CLAUDE.md`, `.claude/LESSONS.md` and `docs/rules/eric.md` on your branch; `notes/briefs/rules-common.md` (branch `claude/director-notes`: `git fetch origin claude/director-notes && git show FETCH_HEAD:notes/briefs/rules-common.md`).
2. The review: `notes/review/celebrations-1475-1481.md` on the same branch. Fix your PR's section only: every blocking item and the nits.

- Each finding is a claim: read the code it names, confirm, fix with a focused test where a test is cheap.
- The silent-loop pattern is Sawyer's (#1470, branch `claude/sawyer-celebrations`): a one-shot `victory` carries the cues; `loops.victory` points at a silent `victoryLoop`. Match it.
- A figure keeps its size (eric.md): never raise SIDE_REACH / SIDE_WIDEST or change a guard test to make a pose fit. Change the pose.
- First `git merge origin/main` (plain merge commit), then fix. Run `node scripts/impact.mjs --diff`, the typecheck, the app unit tests (`npx vitest run --project app` or the package's test script), and the starred e2e specs your change touches. CI runs the rest.
- Key-size sheet for each victory you touched: `node scripts/key-sizes.mjs <out.png> --scene <id>` (see `packages/app/src/scenes.ts`); push stills to `<your branch>-stills` (never merged), not to the PR branch.
- Push plain commits to the PR's branch (no force-push, rebase or empty commits). Commit messages end only with the `Claude-Session:` line. No `.pr-body*` file on the branch.
- Report to the director with send_message (session_id "@parent"): one line per finding (`Fixed (sha)` / `Not real (why)`), the stills paths, the checks you ran. Then end your run. Don't open PRs, don't wait on CI, don't merge.

Standing limits: never print secrets or env vars, never touch Cloudflare, never inspect processes or auth files, never call session tools beyond your report. American English.
