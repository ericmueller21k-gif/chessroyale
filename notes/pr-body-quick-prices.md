**What changed**
- Our residents' program prices each quick move of a ranked 1 v 1 side (made within 3 seconds, over a minute on the clock) at a level 800 lower too. The side keeps the number (`q`) beside its prices.
- New reading `duelQuick` (`packages/anticheat/src/quick-moves.ts`) for the full file: do the quick moves fit a much weaker player better than one of their level?
- **Logged only.** No level, case, pool or result reads any of it, and no game waits for it. If the number is missing or wrong, the side counts as priced as before.
- The measurement scripts behind it (`packages/sim/scripts/anticheat-beyond/`), and the ideas helper's scripts they use (`anticheat-ideas/`, an earlier version).
- Settings: `FAIRPLAY.duel.quick`. Decision: `2027-01-01-quick-move-prices.md`. Pages: `fairplay.md`, `ops.md`.

**Player-visible changes:** none.

**Cost:** about 1 second of our host more a side, at most about 4,100 seconds a day per 1,000 daily players

**Changed checks (old → new):** none changed or removed. New: `quick-moves.test.ts` (6), 2 in `residents-human.test.ts`, 2 in `fairplay-duel-detection.test.ts`.

**Lane:** full (fair play), with an independent review. It takes effect once the residents' program on the host is updated too.
