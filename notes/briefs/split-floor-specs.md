# Split the three floor specs (Opus, medium; light lane; pipeline audit Dec 14, H1)

Every full e2e run waits on one spec file's phone job: town-chat.spec.ts (28 tests, about 1,064 s on phone), then town.spec.ts (855 s)
and battle-tower.spec.ts (1,183 s). The plan spreads whole files (`e2e/ci-shard.mjs`), so splitting each into two by topic brings the
floor to the median shard, about 5 to 8 minutes off every full run. Report: notes/pipeline-audit-2026-12-14.md, T1, on claude/director-notes.

Do:
- Split each of the three into two files by topic (e.g. town-chat.spec.ts and town-chat-2.spec.ts named for what they hold), about
  even in time (e2e/ci-timings.json has each file's time). Move tests whole: no test changes, no new waits. Shared setup goes to a small
  helper or stays duplicated where it's a few lines.
- **Eric's guard tests stay where they are.** docs/rules/eric.md names guard tests by file and title: don't move any of them (or, if a
  split can't avoid it, stop and report rather than editing eric.md: that needs Eric's OK).
- Add the new files to `e2e/areas.json` beside the old ones, and to `e2e/ci-timings.json` with their share of the old file's time.
- Check `node e2e/ci-shard.mjs N 15` for N = 1..15 spreads them, and `node e2e/ci-select.mjs files e2e/town-chat.spec.ts` style checks.
- Run each new file locally once on phone (`npx playwright test <file> --project phone --trace off`; the pinned headless shell is
  missing here: set `executablePath: "/opt/pw-browsers/chromium"` in a scratch copy of the config, never the repo's).

Branch `claude/split-floor-specs` from origin/main. Push work in progress; no force-push, no rebase, no empty commits. Don't open the PR:
put a short PR body (under 40 lines) in your report with send_message to "@parent". Commit messages end with the Claude-Session line only.
Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools, or read auth/config files.
American English.
