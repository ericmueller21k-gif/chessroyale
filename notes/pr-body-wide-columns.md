A boss battle's three columns now start where they leave the board as big as two columns do, so the board never shrinks as the window widens (finding 24).

**What changes at 1280 px wide**

| Board, px | 1280 x 720 | 1280 x 800 |
|---|---|---|
| Raid with bots | 504 to 536, now two columns | 504 to 536, now two columns |
| Online raid | 504, unchanged | 504 to 528, now two columns |
| Tower party | 504, unchanged | 504, unchanged |
| Boss alone, tower floor, Hidden Boss | unchanged | unchanged |

- **From 1100 px up to the switch:** two columns stay, with the board's 1099 px size. At 1100 x 800 an online raid goes from 320 to 528 px and Boss alone from 424 to 600, and the raid's chat is back.
- **The switch:** 1312 px wide for a raid and 1276 for Boss alone, sooner in a short window. One flat width would shrink boards: 1320 takes an online raid at 1280 x 680 from 504 to 408.
- **How:** `wide-columns.ts` decides from the window's size and the kind of match. The CSS (`data-wide`) and the code (`useWide()`) read that answer.
- **Same as before:** at all eight key sizes and 1536 x 730, in 13 modes, old and new CSS were swapped on one frozen page. No element's box or style differs.

**For Eric to know**
- A raid's boss is drawn at half size beside two columns, as at 1024 px today. At 1280 x 800 he goes from 96 x 120 to 48 x 60 px.
- The 50 v 50 has the same drop and is left alone: 624 px at 1099 x 800, 320 at 1100, 504 at 1280. Eric approved its frame on Nov 26.
- An online raid with chat turned off keeps the same columns, so in a short window its board can still step down at the switch. It is never smaller than today.
- Don Dough's timers go in the boss's bar where a two-column raid or tower party drew them nowhere (900 x 700 too). Found by reading the code; no such fight was played.

**Needs Eric's OK:** no test that guards a rule in `docs/rules/eric.md` changed what it expects. Two files that hold guards were edited: `battle-tower.spec.ts` (one check added) and `desktop-board.spec.ts` (below). The smaller raid boss may touch his rule that figures keep their size against each other.

**Changed checks, old to new**
- `desktop-board.spec.ts`, a raid at 1280 x 800: board 504 to 536; moves 28 px off the board to 11 to 16.5; the moves' foot 12 px over the God King's frame is no longer checked there. New: whether the scoreboard column shows.
- `board-layout.spec.ts`, a raid at 1280 x 800: board x 458, 504 px to x 334, 536 px; scoreboard on the left to under the moves; the moves' gap and height as at 1024 x 768. Two unused rows of `MAIN_TOWER` removed.
- `tiger-wired.test.ts`: the pump's `--bd-h` text now has the `--bd-most` cap; the share it checks is the same.
- **New:** `boardNeverShrinks` walks 1024 to 1400 px at two heights, light and dark, in Boss alone, both raids, both Hidden Boss phases, a tower floor and a tower party. The first five fail on main. Also `wide-columns.test.ts`.

**Tested here:** typecheck, the app's 4,644 unit tests, the changed specs and five nearby ones on desktop. CI hasn't run. Targeted lane. Stills and the 20 px table: branch `stills/wide-columns`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu1mP4hBkRDvWzp3w6
