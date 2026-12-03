## 1 v 1 fair play on real games at scale: 5,125 random clean players, 1,100 improvers, 1,000 new accounts, 600 in 1+1

Full lane (fair play). Brief: `notes/briefs/anticheat-real-games-scale.md`. Players see nothing new. One setting changed, timing's
bullet numbers, which a reviewer reads and which never flag. What would be measured, and when a bar would change here, were pushed
before any number was read (`docs/decisions/2026-12-02-anticheat-real-scale.md`); its "What came of it" says what the rules gave.
The full numbers: `reports/anticheat-real.md`, "At scale (Dec 3)".

### What changed

- `reports/anticheat-real.md`: the "At scale" section, first. The first run's text stays as it was, with a line where the scale run
  narrows one of its gaps, and "How to run it" has the scale run's commands.
- `docs/decisions/2026-12-02-anticheat-real-scale.md`: what came of the rules set beforehand, and the one call made (below).
- `packages/core/src/settings.ts`: `timing.clean.bullet` from 301 clean 1+1 players (rule 4, set beforehand; it borrowed blitz's).
- `packages/sim/scripts/anticheat-real/scale.ts`: the read's last steps (rule 2 read on the fit half, `READ_BARS` for a proposal's
  catch, the slow total's highest). The rest of the pipeline (`scale.ts`, `seal.ts` and small changes to `analyze.ts`, `judge.ts`,
  `scan.ts` and `anchored.ts`) and the decision note as set beforehand reached main through #1190, which merged this branch.
- `docs/areas/fairplay.md`: the bars paragraph and the gaps carry the scale numbers.

### Numbers (today's rules on main: #1157 and the slow total, #1190)

- **Random clean players:** 3 of 5,125 reviewed over 30 games, 0.6 per 1,000 (95% range 0.2 to 1.7); at watch or review 2.7. By band
  0 to 2.1, by speed 0 to 0.9; within Maia's range 0.5 (2 of 4,335), past it 1.3 (1 of 790). Reweighted to the month's players 0.29.
- **The tail fit:** 0.48 per 1,000 over 30 games at today's bars; the run's far tail is heavier, and fitted past the 99th percentile
  (which matches the measured runs) it gives 0.76, or 0.91 with every path fitted that way. The definition of done's limit is 5.
- **New accounts:** 1 of 1,000 reviewed (1.0, 0.2 to 5.6). **1+1 bullet:** 0 of 600 (0 to 6.4), one at watch by the 2nd/3rd check.
- **Improvers read anchored:** 6 of 1,100 reviewed (5.5, 2.5 to 12); 5 with #1157 alone, 3 before it. Rapid improvers 11 (4.4 to 28).
  Engine preparation at four moves a game: 888 per 1,000 reviewed (755 with #1157 alone, 608 before it).
- **Clean highest against the bars:** one game 8.07 (bar 8), the run 22.3 (14; within 10 games 16.0), two in a row 9.73 (11), the
  2nd/3rd check 11.98 (watch 6, review 20), the slow total's 99.9th percentile 13.0 (14).
- **Marked players and planted engine users** read as the first run's did: the marked and gone 7% within 10 games (16% of those whose
  results stood out); an engine on every move 97% within 10 games, on 40% of moves 39%.
- **The rules set beforehand:** no bar up, none down, no bullet bar; timing's bullet numbers replaced.

### The call made here

Rule 2 didn't name which lowered bars it tests. The tables it pointed to lower all three bars together, so those are the steps it
tests, and they fail. Lowering one bar alone was picked after seeing the numbers, so those go to the director and Eric as proposals,
with their catch (the report's "Proposals"). Read on rule 2's terms anyway, none of them would pass either.

### Proposals for the director and Eric (not done here)

1. **Keep today's bars.** Measured 0.6 per 1,000, fitted 0.48 to 0.91; no step down meets the rules.
2. **The run's review at 12, not recommended.** The one lowering with real catch (within 10 games: an engine on 40% of moves 39% → 47%,
   on 30% 10% → 16%), and it reviews no new random clean player, but honest improvers go 5.5 → 9.1 per 1,000 (rapid 11 → 20) and the
   far-tail fitted clean rate 0.91 → 1.41. The slow total shipped Dec 3 for the same users; watch its catch first.
3. **Two in a row at 10, not worth it.** No planted kind gains more than a point within 10 games.
4. **Timing's blitz and rapid numbers from this run** (1,741 and 588 players; rapid's move half a standard deviation in three parts).
   Reviewer facts only. The numbers are in the report.
5. **Improvers' cost, to name:** 5.5 per 1,000 under today's rules, rapid 11 (4.4 to 28); about 0.1 per 1,000 overall. It buys
   preparation's catch at four moves, 608 → 888.
6. **A wider read past Maia's range:** 1 of 790 reviewed (0.2 to 7.1); every player over 2400 in the month would settle those bars.
7. **An active player's year:** at ten ranked games a day, a 5.7% to 10.5% chance of one false review in a year (blocks of 30 games).

### Privacy (the brief's rules)

Nothing committed or uploaded holds a name, a game id, a time or a label. The runs went from the throwaway branch
`claude/anticheat-scale-batch` (to delete); every runner sealed its output under the run's key, whose private half stays in the local
cache. The plan names a side only by where its game sits in the month's public file. Batch runs: 46937263133 (scan), 46950580208,
46985045097, 47005027918 (judging); about 280 runner-hours over 14 hours.

### Checks changed (old → new)

- No test check changed or removed.
- One setting: `timing.clean.bullet`, was blitz's numbers (`mean` [0.222, 4.701, −0.168, 0.585, 0.271, 0.54, 1.197]), now 1+1's own
  ([0.204, 5.035, −0.151, 0.514, 0.362, 0.66, 0.937]).

### Tests run

`npm run typecheck`; anticheat (all, 132); server `fairplay-duel-detection` and `fairplay-duel` (57). The read itself: every set read
on today's code (and on 73cda6014 for main's rules before #1157), 10,255 player sets, none incomplete.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvncuufz1kYcqyqhKU
