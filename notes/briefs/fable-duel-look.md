# A fresh look at 1 v 1 cheat detection (Fable, default effort; read-only)

**Eric, Dec 1:** "Is it worth having Fable take a look at ... the high level overview of the cheat detection and seeing if there's some
optimization? ... just have a quick peek and see if there's anything odd."

You didn't build this; that's the point. HunChess is an online chess game. Ranked 1 v 1 games are checked automatically for engine help;
a flag sends the player to a review (their rank held, a person or our scheduled reviewer decides), never a ban. It was built today in
three PRs, all merged on `main`.

Read, in this order (on `origin/main`):
- `docs/areas/fairplay.md` (the 1 v 1 sections), the decisions `docs/decisions/2026-12-01-duel-detection*.md`
- `reports/fairplay-duel.md` (the simulation: how honest players and engine users of each kind and rating come out)
- the code: `packages/core/src/duel-fairplay.ts` (the scoring), `packages/server/src/fairplay-duel.ts` (collecting, checking, the queue),
  `FAIRPLAY.duel` in `packages/core/src/settings.ts`, `scripts/residents/human.ts` (move pricing with Maia), and the simulation
  `packages/sim/scripts/fairplay-duel-sim.ts`.
- `CLAUDE.md`'s "Computing priorities" (players' devices first, our server only when truly needed).

Then step back and answer, plainly:
1. **Anything odd:** a part that's more complicated than what it buys, two mechanisms doing one job, a number that looks hand-tuned to
   the sim, a place the sim could be flattering itself, an honest player it would treat unfairly, an easy way around it.
2. **Optimization:** the biggest gain available in how fast engine users are caught, or in fewer honest players reviewed. Include any
   approach you'd take instead, from what's known about chess cheat detection, if it would beat this.
3. **What to leave alone:** parts that look right.

Keep it to what matters most: at most 10 points, each with where (file:line or section), why, and what you'd do. One page, `review.md`,
pushed to an orphan branch `review/fable-duel-look`. Don't change code. Commits end with only `Claude-Session: <your session URL>`.
American English, plain sentences (`docs/rules/writing.md`). Use `gh api` REST for GitHub (gh porcelain doesn't work here).
