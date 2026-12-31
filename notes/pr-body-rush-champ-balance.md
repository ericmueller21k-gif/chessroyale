# Rush: no champion is a waste or a sure pick

**Players see** (Rush is admins only)
- **14 champions have new numbers.** The Stranger, Chandy, Birdie, Grex and Santa are easier to beat or weaker; Big Boy, Alfil, Sawyer, Dash, Hollow and Puddles do more. Timber and Don Dough
  are toned down. Every cost is the same.
- **Boingo's Funhouse** turns pieces on its 3 files over the whole board. It was only your half. New text: "Crooked mirrors turn their pieces around on 3 files, all but rooks and forks."
- **Three ready-made decks** hold other champions: the second, third and fourth. All 22 are still in at least one.

**Between two good players**

| | Before | Now | Goal |
|---|---|---|---|
| Two of a champion in a deck, all 22 | 37 to 79% | 47 to 56% | 42 to 58% |
| The four ready-made decks | 62, 31, 57, 49% | 50, 47, 56, 47% | 43 to 57% |
| Half of a champion's stays are over within | 41 s at most | 33 s at most | about 40 s |

**Missed**
- One stay in ten of the big champions still lasts two to three minutes.
- A good player on normal still has 90 to 99 seconds in the middle without a point. The goal was 60.
- On hard, someone who taps every 3 seconds and never looks wins 11% (8% before, limit 10).

**The tool:** `rush-champions.ts` plays two good players on every core and takes its times from `RUSH`. New tables: `decks`, `quiet` and `taps`.

**Changed checks, old → new**
- `rush-champion-clown.test.ts`, the Funhouse: a piece past the middle on those files isn't turned → it is turned.
- None added or removed, and none that guards one of Eric's rules.

**Tests:** typecheck; Rush's unit tests in chess, sim and app; all of app, server and core; `rush`, `rush-hands` and `rush-cards` on phone and desktop (49 passed, 19 skipped by project).
The six most changed looked at in both sizes.

**Lane:** targeted. Report: `reports/rush-champions.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuUnLbP6JwvxSyqcLn
