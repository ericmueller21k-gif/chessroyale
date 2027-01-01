# HunChess AntiCheat: Squads gets a reading of its own, and a review rule that is only logged

Full lane (fair play). Players see nothing new, and nobody is judged differently.

- **What a match keeps:** 18 small counts in its summary (`summary.tally`): how clear the best move was, and whether they found it, before and from move 15. They outlive the picks. No table or column changes.
- **The full file** reads them on the case page. There the moves from 15 on must say it by themselves, so prepared openings alone never read as an engine.
- **The review rule (`levels.squadsHold`, off):** a review that rests on Squads matches would open only while the reading of every pick in the matches averaged is above 0. Off, reviews open as before, and the log, the case page and the morning digest say which ones the rule would have held.
- **Why it's off:** the limit was about 3 of 92 fewer caught on any engine row. With an engine on 20% of picks it's 4 fewer (13 to 9).

**People with a review, today → with the rule on.** 92 real people, about 19 matches of 20 picks each; engine users are the same people with another engine's first choice put in. The stand-in deep check is Stockfish 16 at 500,000 positions a move.

| Of 92 | Before the deep check | As the server runs it (the newest match not deep-checked yet) | After the deep check |
|---|---|---|---|
| Honest | 14→6 | 9→5 | 4→3 |
| Honest, 4 prepared moves every game | 21→18 | 15→13 | 11→10 |
| Engine on every pick | 92→92 | 92→92 | 92→92 |
| Half | 42→42 | 32→32 | 22→22 |
| 30% | 22→21 | 15→15 | 12→12 |
| **20%** | 16→13 | **13→9** | 6→5 |
| A run of 6 a game | 27→27 | 15→15 | 12→12 |
| Only before move 15 | 76→76 | 74→74 | 71→71 |
| Honest for 10 matches, then every pick | 72→69 | 75→74 | 75→74 |
| Honest for 10 matches, then half | 23→21 | 16→14 | 13→13 |

**To rebuild it:** the data is on `claude/director-notes` in `notes/patches/squads-review/`. From a checkout of this branch, with that folder's path in `D`:
`for f in picks deep; do xz -dc "$D/$f.jsonl.xz" > /tmp/$f.jsonl; done; GAMES=29 npx tsx packages/sim/scripts/anticheat-squads/real-review.ts read /tmp/deep.jsonl /tmp/picks.jsonl`

**Tests:** on the final code, with main merged in: typecheck clean, and the units of anticheat, core, server and app all pass (11,078). Not run: e2e.
**Changed checks:** none changed or removed. New: `squads-read.test.ts` (14), one in `full-file.test.ts`, and in `squads-fairplay.test.ts` three lines and five tests: off and logged, held, opens when it crosses 0, opens with no reading, other modes.
**Docs:** `docs/areas/fairplay.md`, `docs/fairplay-reviewer.md`, `docs/decisions/2027-01-01-squads-reading.md`, `docs/decisions/2027-01-01-squads-hold.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvtTuRd7fBUxBhuFAt
