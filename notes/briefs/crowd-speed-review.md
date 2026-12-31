# Brief: independent review of 50 v 50's speed-up (claude/crowd-speed, 5457dfed7)

Read `notes/briefs/rules-common.md` first, then CLAUDE.md, `docs/areas/crowd.md`, `docs/areas/engine.md`, `docs/areas/fairplay.md`. You are read-only:
no push to that branch, no PR, no GitHub comment, don't wait on CI. About 60 to 90 minutes. The author's account is `notes/pr-body-crowd-speed.md`: treat it as claims.

The question: can this change any player's score, the move played, a mark, the order of a random draw, or who is cut? "Never compromise the game."

1. **The last commit (5457dfed7), full lane.** The device that scores a match starts a move's searches early, on its second engine, from the bots' picks.
   - Is a stored result reused only when position, history, moves, nodes, MultiPV, hash state and every engine option are the same as the search it replaces?
     Is a result from a second engine really equal to the first's (fresh hash, one thread)? Prove it with real Stockfish on 20+ varied positions, old path against new.
   - Do the early searches ever delay the ones the match needs, a boss's move, a player's own device work, or a phone's drawing? What cancels them, and when?
   - The host changes in the middle, sleeps, or its second engine dies or never answers; a turn ends early; a person takes a bot's seat; a cut; the match ends.
   - The server's own checks of the host's numbers: unchanged? Does anything reach the server earlier, or anything new reach another device?
   - Any fair-play weakness goes to the director by message only, never in a file, commit or PR text.
2. **The other commits, targeted.** Solo's reveal without the wait for the bots' marks (are the marks still right, and boss battles' waits as they were?); fewer
   redraws (is anything on screen now stale: clocks, vote counts, marks, the scoreboard, a teammate's pick as it happens?); the `:has()` rules moved to
   classes (does every case still set and clear its class, also with no JavaScript state left behind after a match?).
3. **Its tests:** does each new one fail on the old code? Is anything the PR claims left unguarded?
4. Play one whole solo 50 v 50 and one online game on your local server, phone 390x844 and computer 1366x768, and compare with main.

Report to the director by message: MERGE / FIX FIRST / DROP THE LAST COMMIT, then findings by weight, each with file:line and how you know, then what you didn't check.
