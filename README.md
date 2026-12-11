# The vote screen's pawns (branch claude/crowd-pawns): traces and the key-sizes sheet

These are Chrome traces from Playwright with CDP, using the phone project at 4x CPU. Each run traces the first vote's mount (the Bot level OK)
and the turnover into vote 2. Four builds took turns over 3 rounds: main, main plus this branch, #1367's branch (solo-first-render), and
#1367 plus this branch. Round 3's traces are here. `compare-3-rounds.txt` has every round.
Re-run: `tools/cmp.sh 3` (tools/vote.spec.ts, with a pw config like solo-first-render's).
`crowd-vote-2-key-sizes.png` shows every key size 2.6 s into vote 2.
