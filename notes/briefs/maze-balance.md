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

## Added (Eric, Dec 19): every way tokens come in
"It must consider how tokens are gained through gifts and matches as well in its calculation and runs"
- **Gifts:** every present's real contents and odds (tokens, coal, a lost token, traps, the golden present), opened as the bots open them.
- **Matches:** a minion's match gives tokens through its match challenges (docs/areas/match-challenges.md: three a match, one mandatory,
  two optional, each with its token reward; read the real reward table, never a copy). Model each challenge's completion by the player's
  rating and the minion's (estimate from the challenge's kind; say how, and calibrate against any data we have), and a won match without
  its optional challenges. A lost fight gives what the rules say.
- The best-line search counts both: which fights and presents pay for themselves. The sweeps vary the challenges' rewards and the
  presents' odds along with the starting tokens, and the recommendation covers all three (start, gifts, match rewards).
- The report shows, per bot and rating, where tokens came from (start / presents / matches) and where they went.

## Added (Eric, Dec 19, 02:30Z): the roll
After every move one random special piece (knight, bishop, rook, queen or king, equal odds) is usable besides the pawn
(maze-playtest-2, point 4). The bots play with it, the best-line search treats the roll as chance (report the best line's expected token
cost and its spread, not a single path), and the sweeps include the roll's weights (`DUNGEON_TOKENS`) and how often a run needs the free
reroll when stuck.

## Added (Eric, Dec 19, 02:40Z): piece pickups
Spinning pieces on tiles (maze-playtest-2, point 5): walking over one gives +1 of that piece and forces the next roll to it. Count them as
a token source in the report, and include their number, kinds and places in the sweeps and the recommendation.
