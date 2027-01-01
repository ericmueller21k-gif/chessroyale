# Review: the faster way out of the 1 v 1 silent pool (b4)

Read the top of `notes/briefs/rules-common.md` first, then CLAUDE.md on main ("Treat this repo as private"), `docs/areas/anticheat-v1.md` and the release part of `docs/areas/fairplay.md`. The code: branch claude/way-out at cd74216740e474cabb43bfcad84e4dc2b84f5fe2, behind `FAIRPLAY.anticheat.release.odds.on` (false). The rule in words and its frozen pass mark: `packages/sim/scripts/anticheat-real/WAY-OUT-PASS.md`. About 45 minutes, no fuzz marathons.

An honest player moved by mistake must get out sooner; a full-time cheater must not. A mistake here either lets cheaters back to honest players or changes today's release by accident. Check:

1. **Off is exactly today.** With the setting off, does any path, number, stored value or cost differ from main (the changes in `decide.ts`, `duel-odds.ts` and `scripts/residents/spread-estimate.ts` included)?
2. **On is exactly b4.** Each condition on the page against the code: which games count and from when (only after the move to the pool?), 15 counted moves, both readings with the worse one, each of the three engine users at 7 to 1, no single game above -1, below watch. Two games the same, a game read twice, a game voided, a game with few or no readable moves, a deep read that failed three times, a game still waiting.
3. **Never let out by it:** a second pooling within 90 days, a player the crowd or a person put there, a locked one, a banned one, someone with an open case. Is each shown by a test?
4. **After a release:** do the two-game rule and the watch start clean or from old games? Can a player be let out and put back by the same games?
5. **Missing numbers:** prices or readings absent, in the wrong order, or from an older version: does it hold the player (right) or free them (wrong)?
6. **Could a cheater plan his way out with it?** Judge the rule's own logic only, from the page's numbers.
7. **The read's script** (`way-out-unseen.ts` at 02e8d625f): does it measure this rule and this page? Say at once if it doesn't: nobody has opened the 246 people yet.
8. Checks changed, old to new; the cost of one finished pool game against today.

Findings on your own branch review/way-out (reports/reviews/2027-01-01-way-out.md: file:line, the steps, what happens, how bad, the smallest fix), failing probes beside them. Then tell the director (session_01JuCWRvS8s1R844zXALBNfq) and the author (session_01JuCWRsLn4mrfQC3WuwpS3V): SHIP, SHIP AFTER FIXES or NOT YET. Anything on point 7 goes to both as soon as you see it. Fix nothing on the author's branch.
