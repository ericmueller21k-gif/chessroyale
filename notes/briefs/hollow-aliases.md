# Bosses: Hollow's last six step aliases (Opus, xhigh, alone; boss lane; about 45 minutes)

**Eric's OK (Nov 30: "All good to go"):** the guard test `packages/chess/test/hollow-bulbs.test.ts` ("Solo against Hollow" in
`docs/rules/eric.md`) may move onto the step API, its checks the same. Record that OK, word for word, in your decision note and in the
guard's entry in `docs/rules/eric.md` (one line: the test now reaches his steps through the step API, Nov 30, Eric's OK).

**The job.** #1107 (merged; `docs/decisions/2026-11-30-boss-aliases.md`) moved every alias caller onto the step API but this guard
test, so six aliases stay in `packages/chess/src/runner.ts`: `lightsOutDue`, `startLightsOut`, `finishLightsOut`, `darkForcedDue`,
`playDarkForced`, `applyDarkForced`. Move `hollow-bulbs.test.ts` onto the step API with the helpers in `packages/chess/test/steps-lib.ts`
(`dueKind`, `playDue`, `landDue`, `startLightsOut`, `battleOf`) the way #1107 did, every expectation the same or stronger, never
weaker; then delete the six aliases and their `RUNNER_STEPS` entries in `boss-kit-lib.ts`. Any other caller (`grep` the whole repo,
app and server too) moves the same way. Where an old check reached Hollow's own guard below the runner's due check (a second
`finishLightsOut`), keep reaching it with `hollowBattle.finishLightsOut(battleOf(r), …)`, as #1107's review fix did.

**Also (two one-line edits):** add "Eric's OK, Nov 30, 2026: \"All good to go\"." to `docs/decisions/2026-11-30-mode-ranks-pr1b.md` (his
answer on the super-strong lobby: −16 for a 1,200 last among 1,900s, −20 among equals) and to
`docs/decisions/2026-11-30-boss-turn-hold.md` (his answer on the videos).

**Prove it.** The typecheck; packages/chess's and server's unit tests (the kit and parity with `KIT_PAIR_SHARE` unset, once);
`boss-steps-trace.ts` before and after: identical. No fuzz, no e2e beyond CI. The PR body lists the guard test's changed setup lines
old → new and says no expectation was loosened.

**Finish.** Push to `claude/hollow-aliases`; PR body to `notes/pr-body.md` on your branch (under 30 lines). Don't open the PR or wait
on CI. Commits end with only `Claude-Session: <your session URL>`, no model name. American English. Never name the Hidden Boss.
