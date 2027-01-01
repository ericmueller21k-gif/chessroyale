# Flat positions don't count in a crowd match's score; Squads' own fair-play reading

Full lane (fair play). Players see no change. Numbers and limits: `notes/anticheat/squads.md` on `claude/director-notes`.

**1. Flat positions (live when merged).** Where 8 moves or more (or every legal one) are within 2 points of the best, nearly any pick reads as the engine's. 50 v 50, raids and Squads leave those picks out of the match's score (`scoreSkip`, `signals.flatMoves`; 0 turns it off) and the deep re-check doesn't search them. 1 v 1, the room record and `skipReason` are unchanged.

Real people's games with planted engine moves, % of matches on watch, before to after:

| | Squads, 96 people | 50 v 50 (room played by Maia), 134 people |
|---|---|---|
| Honest | 6.6 to 2.4 | 5.4 to 1.7 |
| Honest, 4 moves prepared in every game | 44 to 33 | 38 to 33 |
| Engine on every pick | 93 to 88 | 75 to 64 |
| Engine on half | 35 to 24 | 24 to 18 |

**It is not shown to be a better detector:** at the same honest rate it catches about as many engine users as a higher watch bar would. Simulated with the deep check, an engine on every move is pooled within 5 matches 95% of the time in 50 v 50 (98% before) and 90% with no crowd (96%).

**For the reviewer**
- About 13% of picks stop counting, so Santa's and the Snowman's "8 judged moves" are reached a little less often (`santa-match.ts`, `holdReason`). Not measured.
- Stored summaries keep their old numbers until a deep check works them out again.

**2. Squads' own reading (nothing calls it yet).** `squads-tally.ts` keeps 18 small counts of a match, and `squads-read.ts` says what they mean over several matches. The picks from move 15 on must say it by themselves, so prepared openings alone don't flag anyone. The wiring is `notes/tools/squads-wiring.patch`, for after the full file is in.

**Checks.** Typecheck; unit tests of anticheat and core (877), server and app with two chess files (9,999 passed, 4 skipped). Changed checks: none. New: `squads-read.test.ts` (8), one each in `fairplay.test.ts` and `fairplay-deep.test.ts`. e2e not run locally.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvtTuRd7fBUxBhuFAt
