# Brief: today's e2e flakes, fixed at their cause (Dec 4)

Opus, effort high (timing and layout; tests only change with care). Flaky means it failed once and passed on the retry. That counts as red
and blocks every PR it lands on. CLAUDE.md: "a flake is fixed at its cause, never hidden".

1. **`e2e/formats.spec.ts:136` [desktop]**, the God King's cut-in on a computer. It counts frames where the page had a scrollbar.
   - Expected 0, got 9 to 10. It happened on #1245 twice (once on each try) and on #1243 (passed on the retry).
   - The boxes check passed every time. Only the page's scroll size changed.
   - Find which element overflows and when (scrollWidth or scrollHeight, during the cut-in or the reply), then fix the app so it can't.
     Never loosen the count: it is Eric's Dec 2 rule. `docs/rules/eric.md` lists its guard, and any edit to it needs Eric's OK.
   - Adding diagnostics to the test's per-frame log is fine when the check stays the same. Say so in the PR.
   - Traces: run 47398251680 artifact e2e-report-shard-13. #1245's runs are in its PR checks.
2. **`e2e/town.spec.ts:1194` [phone]**, "tables full: a bot's Play is greyed…". It failed with "Tempo Tess: card stays put" (town.spec.ts:1054).
   Trace: run 47398251680, artifact e2e-report-shard-2.
3. **`e2e/town-chat.spec.ts:1309` [phone]**: "the chip took its old place back", 18 against under 15. Seen on #1245's re-run.
4. Older ones still open: `town.spec:539` and `fairplay.spec:74` (STATUS has their notes).

For each one: reproduce it if you can (throttled CPU, `--repeat-each`), name its cause, fix it, and show it passing at least 20 repeats.
Branch `claude/flakes-dec4` from main. Push at each step. Write the PR body to `notes/pr-body-flakes-dec4.md` on `claude/director-notes`.
Commits end with only `Claude-Session:`.
