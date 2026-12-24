# A phone draws one scoreboard

**What changes for players:** nothing on screen. A phone does less work in a match.

**The cause.** The computer's scoreboard beside the board (`SideTower`) was drawn at every size and hidden by CSS under 1100 px, so a phone had two lists in the page for the whole battle. They redraw at different moments: `tower-party.spec.ts:174` saw one flame if it looked between the two redraws, and two after both. In a 50 v 50 on a phone, 51 rows were drawn out of sight beside the 3 shown, each running its points' count-up after a reveal.

**The fix.** `SideTower` draws its list only in a window with its column, by the same query the CSS uses (`useMedia(WIDE)`). The column itself stays, so nothing moves.

**Lane: targeted.** No words changed.

**Changed checks (old → new)**, all in `tower-party.spec.ts`:
- The rows measured: only those on screen → every row in the page, still exactly 2, so a second list fails it every time.
- New: at 1180 x 820 the list beside the board shows its 2 rows, and back at 390 x 844 it's gone.
- The comment about two equal ratings is corrected.

**Tests:** the changed test failed on the old app (4 rows for 2) and passes now. On a computer, three passed: the 50 v 50's layout, the column rule (unchanged), and tapping a name in the list. Typecheck passes in app and e2e. CI runs the rest.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtgF8BGFqqJdbofuHh
