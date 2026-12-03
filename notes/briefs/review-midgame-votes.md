# Review: #1186, 50 v 50's mid-game votes and Extra time. Opus, xhigh, read-only. About 45 min

Full lane (match rules, protocol: a new `extraTime` message). Branch `claude/crowd-midgame-votes`. The design (`docs/ideas/crowd-midgame-votes.md`
on the branch, now built), the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1186 --jq .body`), Eric's answers (look: the
pre-game vote's plain board over the real one, no blur; everyone still in votes together; "Extra time"; both 30 s on one move). Check: solo and
online agree (the runner, the lobby, `extraTimeAt`); the restart (cuts by the new board's move number, banks refill, scores/streaks/misses kept,
opening allowance again, the random opening seeded and never the match's own); a vote with no person still in; ties; disconnects during a vote
and during Extra time (nobody holds the board up); Extra time can't be gamed (only the player's own pick time; the turn ends right; the other
side gains nothing but looking); the old cut clock vote left alone; protocol back-compat for an older client; the Handbook text; tests that
pass with the change reverted. Probe with unit tests where you doubt. `review.md` on orphan branch `review/crowd-midgame-votes`: verdict,
Must / Should / Nits with file:line and a failing case. Three-line report. Commits end only with `Claude-Session: <your session URL>`.
