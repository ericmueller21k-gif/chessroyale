# Town bots (and 1 v 1 bots) without Maia: as strong as they say (Dec 24)

Read first: `notes/briefs/rules-common.md`, `notes/briefs/wave2-common.md`, `docs/areas/` pages that `node scripts/impact.mjs packages/app/src/duel.ts` names,
`reports/easy-stand-in.md` and `docs/decisions/2026-12-24-boss-levels-no-maia.md` (branch claude/boss-levels-no-maia, PR #1756; it may be in main when you start).

**The problem.** `packages/app/src/duel.ts`: a bot plays Maia at its rating, or Stockfish at that strength while Maia loads, when it can't load, or above its
ceiling (`RANKED_1V1.bot`). Stockfish's weakest setting is about 1320 with no blunders, so without Maia a 700 bot plays like 1320. PR #1756 fixed the same
thing for the bosses with the easy stand-in (`BOSS_STAND_IN`, `easyDraw`). Eric wants easy town battles really easy (Dec 23).

**The job**
1. Measure first: which bots a player meets in town and in a 1 v 1 with no opponent (their ratings), and how often a device plays them without Maia (loading, too
   slow, not allowed). Say what a win against each pays and whether it moves a rating.
2. Below the rating where Stockfish is honest, use the same draw the bosses use (one shared function and one setting; don't copy it). Tune only if the numbers
   ask for it: a bot at R should score about 50% against a Maia player at R, at 700, 900, 1100, 1300 and 1500, 98 games a cell, on GitHub's runners (batch.yml).
3. Maia takes over from the next move once she's loaded, as with the bosses, if the code already allows it.
4. The Bots who play on the Colosseum's floor (`packages/app/src/colosseum/match.ts`) are only shown: leave them.
5. If a bot's game can move a rating or pay coins, it's the full lane and gets an independent review: say so in the PR body.

**Not in this job:** Maia herself, ratings, pay, anything on screen.
**Hand-off:** branch `claude/town-bots-no-maia`, a table before / after / with Maia, a decision note of at most 250 words, `notes/pr-body-town-bots.md` on
claude/director-notes (at most 40 lines), and the sha by message to the director, session_01JuCWRvS8s1R844zXALBNfq. The director opens the PR.
