**What changed**
- Our residents' program prices each quick move of a ranked 1 v 1 side (made within 3 seconds, over a minute on the clock) at a level 800 lower too. The side keeps the number (`q`) beside its prices. New accounts and sides read below 1800 get none.
- New reading `duelQuick` (`packages/anticheat/src/quick-moves.ts`) for the full file: do the quick moves fit a much weaker player better than one of their level? It skips bullet and new accounts.
- **Logged only.** No level, case, pool or result reads any of it. The questions get 5 seconds in all for a side, after its prices are in; the answers that came in time are kept, and if Maia gets stuck on one, the prices are posted without them.
- The measurement scripts behind it (`packages/sim/scripts/anticheat-beyond/`), and the ideas helper's scripts they use (`anticheat-ideas/`, an earlier version).
- Settings: `FAIRPLAY.duel.quick`. Decision: `2027-01-01-quick-move-prices.md`. Pages: `fairplay.md`, `ops.md`.

**Player-visible changes:** one line of the privacy page: ranked 1 v 1 moves are compared with "the way players at your level and below usually play", and the page's date.

**Cost:** about 1 second of our host more a side, at most about 4,100 seconds a day per 1,000 daily players (about 5% of one processor; 4 ranked games a player a day; timed on 10 real sides, not on the host).

**Changed checks (old → new):** none of main's changed or removed. New: 8 in `quick-moves.test.ts`, 5 in `residents-human.test.ts`, 3 in `fairplay-duel-detection.test.ts`.

**Checked:** typecheck of every package and the full unit suite. Independent review: ship after fixes, all eight fixed. Delta review: ship. The privacy line was looked at in all eight key sizes. Not run locally: any e2e, or the program on the real host.


**Lane:** full (fair play). Nothing is logged until the residents' program on the host is updated too.
