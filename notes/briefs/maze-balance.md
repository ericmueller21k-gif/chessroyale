# Brief: the token maze's balance, by simulation (Dec 19)

Eric, Dec 19: "we need a helper to actually calculate the dungeon spaces and theoretical best lines to get to the boss and essentially
simulate 1000 or so idk whatever you think, but it should be able to tell us a balanced amount of tokens to have and to get throughout
the dungeon to make it somewhat challenging, not too hard or easy"

Start after `claude/maze-playtest-2` merges (it adds the pawn's two-step rule, which changes the best lines). Read docs/areas/dungeon-tokens.md,
packages/app/src/dungeon-tokens/{maze,rules,state}.ts and `DUNGEON_TOKENS` in packages/core/src/settings.ts.

## The job (Opus, effort xhigh: balance numbers decide whether the mode works; runs alone)
A pure simulator over the real rules (import rules.ts and state.ts; never a copy of them), `packages/sim/src/dungeon/` with a script
`npm run sim:dungeon` writing `reports/dungeon-balance.md`.
1. **The best line.** An exact search over (tile, tokens left, last move's direction, minions beaten, presents opened, extra life) from
   the start to Santa: the fewest tokens of each kind needed, the routes that do it, and which presents and side paths are worth it.
   Show the best line on an ASCII map in the report.
2. **Players who can't see the map.** The real player sees only what the fog shows (`run.seen`). Bots that explore under the fog:
   a careful one (plans with what it has seen, spends cheap tokens first), a typical one (greedy toward the unexplored, some waste),
   a careless one (random among sensible moves, opens every present). Minion fights: won at a chance from the player's rating against
   the minion's Maia rating (an Elo curve; ratings 800, 1200, 1600), and a loss costs as the rules say (extra life, back to the move's start).
   Present contents drawn from the real odds.
3. **Sweeps.** 1,000 runs per bot per rating per setting (more if the numbers wobble; give confidence intervals), over the starting
   tokens per piece and the presents' contents and odds. Report for each: reaches Santa (%), tokens left at Santa, moves, fights lost,
   dead ends entered, runs stuck with no move (that must be about zero with sensible play: say how the game handles it).
4. **A recommendation**, in `DUNGEON_TOKENS` (one PR with the numbers and the report). The director's target (Eric: "somewhat
   challenging, not too hard or easy"): the careful 1200 player reaches Santa about 85 to 90% of the time with few tokens to spare; the
   typical 1200 player about 60 to 70%; the careless one about 30 to 40%; the best line needs well under the starting tokens plus what
   the presents on it give, so a perfect run feels generous. Keep the unlimited-tokens test switch if one exists. Say plainly where the
   map itself (not the numbers) makes it too easy or too hard, e.g. a shortcut or a dead end that traps, and propose map edits
   separately for Eric.

## Rules
Full lane for the numbers? No: the targeted lane plus the sim (a maze prototype behind the admin page; no money, no stored data). One sim
run at the chosen settings for the final report after the sweeps. Unit tests for the search (a tiny maze with a known answer) and that
the sim uses the real rules. Decision note `docs/decisions/2026-12-19-maze-balance.md` (about five lines plus the targets); area page
updated. Branch `claude/maze-balance`. Push at each real step; don't open a PR; report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn)
with send_message: the headline numbers, the recommendation, any map problems, and a PR body. Commit messages end only with the
`Claude-Session:` line. Never force-push. Never print env vars or read auth files. Aim for about two hours.
