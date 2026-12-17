Title: 50 v 50 end page: one story after a resign, capped boards, podium names, headline clear of the gear

From the Crowd playtest of Dec 17 (`claude/playtest-crowd-stills`, REPORT.md), findings 4, 5, 12 and 14. Lane: targeted.

**What changed for players**
- **4, one story after an early resign.** Online, the "resigned" answer carries no losses, so "No moves judged this game." sat over a scored
  Best move and a "brilliant move" review. Now the stage table reads your own judged moves when the server sends none (`lossRows` in
  game.ts). Best and worst come only from judged moves. With nothing judged, the page shows only the line: no boards and no "Your game, move by move".
- **5, the boards.** Each best and worst board is at most 200 px (it was 530 at 1366), and one board or two are centered under the column at every size.
- **12, the podium.** A long name ends in "…" inside its step: at 360 and 390, "King's Indian Kip" ran past the step, cut mid-letter.
- **14, the headline.** It now keeps a 14 px gap from the gear (it was 0 to 5 px at 360 and 390). The size formula has always scaled by letter count, so a longer headline shrinks to fit. At 360 the font goes from 19.7 to 18 px, at 390 from 22 to 20.5 px, and from 430 up it's unchanged.
- No new text. The 50 v 50 end-page scenes name 3rd place "King's Indian Kip" (one of the game's longest bot names), so the cut shows in the sheets.

**Measured at every key size** (the `crowd-unranked` scene, before → after)
- Boards at 1366: 530 + 530 px → 200 + 200, centered (723 = the column's middle). At 768: 364 → 200. Phones are unchanged (160 / 175 / 195).
- Headline gap to the gear: 360: 0 → 11 px; 390: 1 → 10 px; 430 and up: unchanged.
- Stills (before and after, three sheets each: top, podium, boards): branch `claude/crowd-end-page-stills`, commit d34dae81b.

**Checks changed (old → new).** None removed or loosened. Added:
- `packages/app/test/results-rows.test.ts`: a new case. With no server losses, the rows come from your judged moves. The server's own list wins when it has any. No judged move gives no rows.
- `e2e/resign.spec.ts`, the laptop end-page test: also opens the 50 v 50 scene (judged moves, no server word) and checks the stage table shows, there is no "No moves judged", both boards are at most 200 px, and they're centered under the column.
- `e2e/resign.spec.ts`, solo 50 v 50 resign: when "No moves judged" shows, there's no best/worst board and no "move by move" button.

**Tests run locally:** results-rows unit test (8 passed), `npm run typecheck`, and both resign tests above (passed).
Coordinated: end-screen.css changes only the headline's two font-size lines, not the coin strip (`claude/end-page-sizes`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRurJtt7MLUh21HoqM6
