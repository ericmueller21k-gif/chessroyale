# Fable: fresh eyes on the whole HunChess AntiCheat — QUEUED (start once built)

**Start when:** #1139 (the package, the silent pool, the lock, release) is merged, the real-games job's Phase 2 (timing, the
2nd/3rd-choice check, the mistake level, the hard-finds count, bars from real Lichess games) is merged, and Rank Protection's payouts
are merged or at least on a branch. Eric, Dec 2: "Let's have a fable look over the whole thing once it's built yea? With fresh eyes".

**Model:** Fable (`model: fable`), read-only, one sitting, effort high. **Don't hand it our conclusions** (Eric, Dec 1: "I don't want
what I'm saying to influence the helper"): give it the code and the data, not the reviews' verdicts or our numbers' story. No links
to earlier review branches.

**Brief to send (as is):**
You're looking at HunChess AntiCheat with fresh eyes: one system that tries to catch people using a chess engine in a game where
real people play each other (1 v 1 ranked, a 100-player crowd mode where each side votes a move, and a 2 v 2 team mode). Read
`packages/anticheat/` (the whole package), how each mode feeds it (search the server for its imports), the matchmaking that keeps
suspected players apart, the settings block, and the sims and reports in `packages/sim/scripts/` and `reports/` whose names start with
fairplay, anticheat or duel. Then, as an outsider who has to trust this with real players' accounts, answer in at most two pages:
1. How would you cheat it? The cheapest ways a motivated cheater gets through, worst first, each with what it would take to close it.
2. How does it hurt an honest player? Who gets pooled, locked or held back wrongly, and how the system would notice.
3. What's built that doesn't earn its place (complexity, cost or fragility for little catch), and what's missing that would.
4. Anything in the numbers that doesn't hold up: a sim that assumes what it should test, a bar set on data it later scores, a
   result that wouldn't survive real players.
5. The one change you'd make first.
Be blunt and specific (file and line). Don't change any code. Write `review.md` to an orphan branch `review/fable-anticheat-whole`
and report in 5 lines. American English. Commits end with only `Claude-Session: <your session URL>`.
