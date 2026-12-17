# Brief: fix the boss-lane review findings on #1492 (Moo & Moon barn) (Dec 17)

You are a fresh helper for the HunChess director (boss lane). One PR, one branch. Read in order:
1. `CLAUDE.md`, `.claude/LESSONS.md` and `docs/rules/eric.md` on your branch; `notes/briefs/rules-common.md` (branch `claude/director-notes`: `git fetch origin claude/director-notes && git show FETCH_HEAD:notes/briefs/rules-common.md`).
2. The review: `notes/review/rooms-1476-1478-1492.md` on the same branch. Fix the #1492 section: both blockers and the hay-stack and areas.json nits (leave the module-load nit).

- Each finding is a claim: read the code it names, confirm, fix with a focused test where a test is cheap.
- First `git merge origin/main` (plain merge commit), then fix. Run `node scripts/impact.mjs --diff`, the typecheck, the app unit tests (`npx vitest run --project app` or the package's test script), and the starred e2e specs your change touches. CI runs the rest.
- Key-size sheet for each victory you touched: `node scripts/key-sizes.mjs <out.png> --scene <id>` (see `packages/app/src/scenes.ts`); push stills to `<your branch>-stills` (never merged), not to the PR branch.
- Push plain commits to the PR's branch (no force-push, rebase or empty commits). Commit messages end only with the `Claude-Session:` line. No `.pr-body*` file on the branch.
- Report to the director with send_message (session_id "@parent"): one line per finding (`Fixed (sha)` / `Not real (why)`), the stills paths, the checks you ran. Then end your run. Don't open PRs, don't wait on CI, don't merge.

Standing limits: never print secrets or env vars, never touch Cloudflare, never inspect processes or auth files, never call session tools beyond your report. American English.

Specific to this job: your branch is `claude/room-moo` (PR #1492). Stills: the walk-in, smack and beam sheets at every key size (`node scripts/key-sizes.mjs`, scenes for the moo room), pushed to `claude/room-moo-stills`. Check by eye that the bell hangs over the board clear of Twinkle and the counter, and that you are fully visible at the start in every cell.
