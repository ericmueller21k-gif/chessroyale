# HunChess AntiCheat: Squads gets a reading of its own, and a review opens only when it leans to an engine

Full lane (fair play). Players see no new screen or text. Fewer honest players go to review in Squads.

- **What a match keeps:** 18 small counts in its summary (`summary.tally`): how clear the best move was, and whether they found it, before and from move 15. They outlive the picks. No table or column changes.
- **The full file** reads them on the case page. The moves from 15 on must say it by themselves, so prepared openings alone never read as an engine.
- **The new rule (`levels.squadsHold`, on; the director's call, Jan 1):** a review that rests on Squads matches opens only while the reading of those matches is above 0. Until then the player is at watch, where the deep check still reads them, and the review opens once the reading crosses 0. If the reading can't be made, it opens as before.
- **Each one held back is logged** once a match, and shown on the case page and in the morning digest.
- **Unchanged:** the pool, sustained strength, other modes, and any review already open.

**92 real people, about 19 Squads matches each, as the server runs it,** with a stand-in deep check (Stockfish 16, 500,000 positions a move). Honest people only, since engine users weren't deep-checked for all 92:

| Honest people, of 92 | Today | With the rule |
|---|---|---|
| A review opens | 9 | 5 |
| Still over the bar after that match is deep-checked | 4 | 3 |

Of the 5, one goes to the pool by sustained strength, which the rule doesn't touch, and one had too few later picks to read. An earlier message said 1 instead of 5: it held reviews when there was no reading, read all their matches, and left out the pooled one.

**Engine users, the same 92 people,** before the deep check: every pick 92 reviewed today and 92 with the rule; half 42 and 41; 30% 22 and 21; 20% 16 and 12; a run of 6 a game 27 and 21; **only before move 15: 76 and 49**, the rule's biggest cost.

**Tests:** typecheck clean. Anticheat and server: 4,548 pass on the final code. Core and app passed in a run just before one last change in the server (a column moved to the end of a query, because `scheduled-run.test.ts` had caught it). Not run: e2e.
**Changed checks:** none changed or removed. New: `squads-read.test.ts` (12), one in `full-file.test.ts`, and in `squads-fairplay.test.ts` three lines and four tests: held and logged, opens when it crosses 0, opens with no reading, other modes.
**Docs:** `docs/areas/fairplay.md`, `docs/fairplay-reviewer.md`, `docs/decisions/2027-01-01-squads-reading.md`, `docs/decisions/2027-01-01-squads-hold.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvtTuRd7fBUxBhuFAt
