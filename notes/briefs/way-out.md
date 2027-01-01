# The way out, faster (version 1.1, job 1)

You are the way-out helper. Read `notes/briefs/rules-common.md` first, then `docs/areas/anticheat-v1.md`, `docs/areas/fairplay.md` ("1 v 1's
release"), `docs/decisions/2026-12-02-residents-spread.md` and `docs/decisions/2026-12-02-anticheat-release-reads-all.md`.
Branch: `claude/way-out` from main. Push as you go.

## The problem
An honest player moved to the silent pool by mistake gets out on their own too slowly: 22 of 97 within 10 pool games, 35 of 86 within 20
(simulated, `packages/sim/scripts/anticheat-real/two-games-way-out.ts`), then a person looks. Eric has been told this is the first thing
fixed after version 1.

## What's known
- Uneven games say little. In one player's 7 pool games on the real server, opponents within 300 points gave 14 counted moves a game, wider gaps 9.
  With only the first quarter of each game's moves, everybody's 83% out within 10 games falls to 41%.
- `pairUp` (core `ranked.ts`) already takes the nearest resident standing in line, but at most 5 stand there and few sit near a middle rating: of
  200, 102 under 1400, 21 at 1400 to 1799, 25 at 1800 to 2199, 52 at 2200 or more.
- For a 1500 (`scripts/residents/spread-estimate.ts`, a model): today's middle gap 400, median wait 67 s. "Within 200, then 20 more a second after
  the minute" in `residentMayJoin` (`packages/server/src/queue.ts`, about 3 lines and a setting): 300 and 75 s. It must hold for everyone who
  meets a resident, never for pooled players alone.

## Do, in this order
1. **Measure what it's worth first.** In the pool simulation, tie each game's counted moves and length to the rating gap (real games by gap, not a
   guess), and give the share of wrongly moved players out within 5, 10 and 20 games at gaps of 0, 100, 200, 300, 400 and today's spread. If even
   games barely help, stop and tell the director what does hold people in.
2. **More residents between 1400 and 2200:** the mix in `RESIDENTS.ratings`, tried in the model at 1000, 1500, 2000 and 2400. Say what happens to
   residents that already exist (their rating, rank and record must not jump) and to real players' waits and opponents at launch.
3. **The range rule,** if it still helps after 2.
4. **The release rule itself** (`FAIRPLAY.anticheat.release`), only if 1 shows the evidence bar is what holds them: propose, with numbers, don't change.

## It must still hold
- Cheaters don't get out more than now: by 20 pool games under 1% on any of the top 3 or best half, 6 to 9% on only the 2nd or 3rd
  (`two-games-mix-pool.ts`), 0% always best.
- Nothing a player can see or time tells a pooled player from anyone else (`e2e/anticheat-v1.spec.ts` compares their answers).
- Waits: say the median and 90th percentile before and after, for pooled and for ordinary players.

## Deliver
A sha, a PR body at `notes/pr-body-way-out.md` on your own branch's message (the director saves it), one table before and after, limits in plain
words. Full lane: the director arranges the review. Measuring scripts about a minute each; split long ones into parallel parts.
