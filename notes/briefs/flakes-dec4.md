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
4. **`e2e/town-controls.spec.ts:514` [phone]**: flaky on MAIN 93676b24 (run 47398063275), which turned main red.
5. **`e2e/tower-party.spec.ts:244` [phone]**, "friends in your solo climb": `[data-tower-result="won"][data-tower-party]` not visible
   (tower-party.spec.ts:214). Seen on #1248 (run 47398654170, shard artifact e2e-report-shard-*).
6. Older ones still open: `town.spec:539` and `fairplay.spec:74` (STATUS has their notes).

**First, look for a common cause.** Five different flakes in three hours (16:50-19:05 UTC). Main's full runs from 01:57 to 17:34 were clean.
Compare runner timings (each shard's minutes) today with yesterday's, and check what merged around 15:00-17:00 (#1242 tower party pay,
#1247 residents deep) for anything that adds load or a timer to every page. One cause fixed beats five spec tweaks.

For each one: reproduce it if you can (throttled CPU, `--repeat-each`), name its cause, fix it, and show it passing at least 20 repeats.
Branch `claude/flakes-dec4` from main. Push at each step. Write the PR body to `notes/pr-body-flakes-dec4.md` on `claude/director-notes`.
Commits end with only `Claude-Session:`.

## Round 2 (21:59): `e2e/town-afk.spec.ts:157` [phone]
"in the background for the limit…": after the clock resumes, the page stays on `/town?…townafk=600,600,4` instead of going home
(town-afk.spec.ts:180, 10 s). Flaky on #1250 (head 0476e896), artifact e2e-report-shard-14. In the passing retry's trace, Ann's page
took 9 s to load the town (waitForFunction 360.7 → 369.9 s) and Bo saw her dropped about 7 s after the pause. Find out what moves her
home after `setHidden(false)` + `clock.resume()` (a socket message, a timer on the page's clock?) and why it can miss 10 s.
Branch from main after #1250 merges, or from `claude/flakes-dec4` if it hasn't.
