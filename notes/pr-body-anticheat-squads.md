# HunChess AntiCheat: Squads gets a reading of its own (logged only)

Full lane (fair play; the full file). Players see no change. No level, case, pool or result reads it: reviews in Squads open on the match scores, as before.

- **What a match keeps:** 18 small counts in its summary (`summary.tally`, `squads-tally.ts`), for matches with no room to compare with: how clear the best move was, and whether they found it, before and from move 15. They outlive the picks. No table or column changes.
- **What reads them:** one more Reader in the full file (`squadsPicks`, `squads-read.ts`), on the case page and in the sum. The moves from 15 on must say it by themselves, so prepared openings alone never read as an engine.
- Scripts that measured it: `packages/sim/scripts/anticheat-squads/`.

**92 real people, about 19 Squads matches each** (engine moves put in; on the judge's numbers):

| | Sent to review by the match scores | Past 20 to 1 on the new reading |
|---|---|---|
| Honest | 14 | 1 |
| Honest, 4 prepared moves every game | 21 | 2 |
| Engine on every pick | 92 | 92 |
| Half | 42 | 48 |
| 30% | 22 | 17 |

With the deep check as the server runs it, 9 of the 14 get a review opened and 4 stay over the bar. All 4 are rated 2200 or more. The whole table, with its limits: `notes/anticheat/squads.md` on `claude/director-notes`.

**Tests:** typecheck clean; anticheat, core and server: 5,271 pass. Not run: e2e, app unit tests.
**Changed checks:** none changed or removed. New: `squads-read.test.ts` (8), one in `full-file.test.ts` (read from what's kept; 50 v 50 and raids aren't), and three lines at the end of the Squads cheater test in `squads-fairplay.test.ts`.
**Docs:** `docs/areas/fairplay.md`, `docs/decisions/2027-01-01-squads-reading.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvtTuRd7fBUxBhuFAt
