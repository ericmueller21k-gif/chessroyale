# Untried ideas for catching part-time engine use in 1 v 1 (Fable, default effort; exploratory)

**Eric, Dec 1:** asked whether there's "some sort of experimental or risky idea that's just untried that we could use with the data we
have", because "it sounds like we're kind of hitting the wall here of what is known".

The problem: HunChess's ranked 1 v 1 detection (on `origin/main`, plus PR #1127 and branch `claude/duel-detection-theory` on top) catches
someone who uses an engine on every move within a few games, but almost never catches someone who uses it on 20-40% of moves, or only now
and then, or who plays the engine's second or third choice. Our own simulation shows the usual signals don't separate them from honest
players. A flag only sends a player to a person's review, never a ban, so an idea may be bold as long as honest players are rarely flagged.

What exists to work with (read what you need): `docs/areas/fairplay.md`, `reports/fairplay-duel.md` (the sim and its kinds),
`packages/core/src/duel-fairplay.ts`, `packages/sim/scripts/fairplay-duel-sim.ts` and its data, the judge (top 8 moves per position at
fixed nodes, deterministic), Maia-3 move probabilities at any rating, per-move clock times and page switches, a player's full game
history, the opponent's moves, our residents' host for heavier checks, the Lichess open database and masters explorer (reachable from
here; their terms apply), and a 337,000-game real sample the theory work already pulled (`packages/sim/data/theory-real.json`, counts).

**The job:** think broadly and propose untried or unusual approaches: anything from the data above that could separate part-time engine
users from honest people. Rank them by expected payoff against risk to honest players. For your top 2 or 3, run a quick, cheap test on
the sim's bank or a small real sample (minutes, not hours; nothing committed to the product), and report what it showed, including
failures. Be honest about what's speculative.

Write one page, `ideas.md`, pushed to an orphan branch `review/fable-duel-ideas`: each idea in plain sentences (what it measures, why it
might work, how it could fool us or hurt honest players, the test and its result). No product code changes. Commits end with only
`Claude-Session: <your session URL>`. American English, plain sentences (`docs/rules/writing.md`). Use `gh api` REST for GitHub.
