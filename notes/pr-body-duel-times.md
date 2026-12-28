# 1 v 1: new times (Bullet 1+1, Blitz 5+3, Rapid 10+0; between them 3+2 and 7+2)

**Player-visible.** Eric's table (Dec 28, "Seems good"). Nothing else on the screen changes.

| Votes | Was | Now |
|---|---|---|
| Both Bullet | 1+1 | 1+1 |
| Bullet and Blitz | 2+1 | 3+2 |
| Both Blitz; Bullet against Rapid; nobody votes | 3+2 | 5+3 |
| Blitz and Rapid | 5+3 | 7+2 |
| Both Rapid | 10+5 | 10+0 |

The Weekly Cup and the Colosseum stay 3+2. The tutorial and the Handbook read the settings: no new text to translate.

**How.** `RANKED_1V1.voted` lists what a vote can give; `controls` keeps every id ever stored. 7+2 and 10+0 are new ids
(`rapid-7-2`, `rapid-10-0`), and 2+1 and 10+5 stay known for old games. The protocol is unchanged. A downloaded PGN takes the clock the server sent.
Practice players spread a clock with no increment over more moves (`RESIDENTS.duel.noIncrement`).
A Weekly Cup game resigned in its versus moment, before it has a control, is stored as the 3+2 it is (the default is now 5+3).
The fair play case card prints a 1 v 1's time with its clock ("Rapid 10+5") instead of the stored id; the data download keeps the ids.

**Checks changed (old → new)**
- Guard test, `ranked-1v1.spec.ts` "two players…": labels "Blitz 3+2", "Rapid 10+5" → "Blitz 5+3", "Rapid 10+0" (Eric's table); the first
  clock "3:00" → "5:00" (the same table, confirmed by the director). Nothing else in it.
- `ranked-1v1.spec.ts` "the start (Eric, Dec 13)": "Pick Blitz 3+2" → "Pick Blitz 5+3"; Bullet and Blitz give "Bullet 2+1" → "Blitz 3+2".
- Unit tests (core ranked, duel-rules, duel-pgn, duel-room, app duel, tutorial-duel, internal-handbook, duel-fairplay): the old times → the
  new ones. Added: 10+0 adds nothing and runs out, an old game keeps its 2+1 or 10+5, PGN `600+0`, a 90-move resident game at 10+0 and 7+2,
  a slow one at 10+0 (guards `hurryMs`), the Weekly Cup game resigned early, and the case card's times (old and new ids).

**Proof**
- Typecheck, the area's unit tests (361) and, locally, the two edited e2e tests, the vote's others and `tutorial-duel` (phone and desktop).
- Across the deploy, real servers and pages, 4 pairs each way: an old page in a new game and a new page in an old game show the right clocks
  and increments. Until it reloads, an old page names 7+2 and 10+0 "Blitz 7+2" and "Blitz 10+0", and flashes Blitz.
- Practice players, 24 minutes on a local server with the votes forced to Blitz and Rapid: 11 games ended, 9 of the 10 with a logged winner
  at 7+2 and one at 10+0, none on time; 6 were still going at the stop. In a pace simulation of 10+0, normal ones lose 0% on time at 100 moves (before: all).
- Every key size, light and dark: branch `stills/duel-times`. The names and clocks fit in every cell.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt9ZQbhyWov54NMX3P
