## Main's two flakes after #1186, fixed at their cause

Main's run 47065436382 (1327cd4b) went red on two tests that each passed only on the retry (phone). Both were test problems. The game was right both times.

**1. `e2e/crowd-play.spec.ts:328`: Extra time stayed 2 after the pick.** The test picked about 160 ms after the clock turned amber (from the trace's step times). The game takes a pick up to `lateGraceMs` (300 ms) past the move's own time as made in it. Solo and the lobby both count the extra from `now - lateGraceMs`, so that pick was on time and spent no extra. The grace is the same unseen slack every move clock gives, in the player's favor, so the game stays as it is. The test now waits in the page until `Date.now() > deadline + lateGraceMs` (the game's own start of the extra) before it picks.

**2. `e2e/grex.spec.ts:285`: nothing charred.** The failed attempt's raid ended in a win at the crowd's 8th move. That is the first move on which the candle's fire can char (it fires on turn 3, the first wave lands on turn 6 and is ablaze two turns later). In a Solo raid the bots' votes pick the crowd's move, so the test can't keep the battle going. On a busy runner Grex was beaten early. Now, when a battle ends with nothing charred, the test starts another raid with a fresh frame watcher, for up to 8 minutes (the test timeout goes from 6 to 9 minutes). The usual run is unchanged: it stops at the first char.

**Proof:** 20 runs of each in a row passed locally (`--repeat-each 20 --retries 0`, 40 of 40 in 36.5 min). One of the Grex runs hit CI's failure mode itself ("battle 1 ended after 9 crowd moves with nothing charred") and passed on battle 2. A forced early stop of battle 1 (a local edit, not committed) also went on to battle 2 and passed. For the crowd test, the old version failed 2 of 6 locally with CI's exact "Received: 2". PR #1193's run 47084736192 failed it on both tries: the retry's trace shows the pick about 70 ms after the amber-clock check passed, the same race. So it fails often, not rarely, and this PR fixes it for every branch once merged. Typecheck passes.

**Lane:** targeted (e2e only, plus docs). The PR's e2e run covers `crowd-play.spec.ts` and `grex.spec.ts`.

**Player-visible changes:** none.

**Changed checks (old → new):**
- crowd-play:328: same check (`extraTimesLeft("you")` reaches 1). The pick now comes after `deadline + lateGraceMs`, not as soon as the amber clock shows.
- grex:285: same checks (at least one char, each char's reveal watched and drawn plain). A battle that ends with nothing charred is followed by another, within 8 minutes, where before the test failed. Timeout 6 → 9 min.

**Docs:** `docs/decisions/2026-12-03-main-flakes-crowd-extra-grex-char.md`. One new lesson (a pick at the clock's edge waits for the game's moment, not the screen's) in `.claude/LESSONS.md` and `docs/history/lessons.md`. One line added to the existing "battle a move longer or shorter" lesson for raids with bots.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvSdtHZMuHUuLALDh6
