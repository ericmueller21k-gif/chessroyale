# Auto chess, the Snowman's match, the search puzzles and the tutorials: seven faults fixed

**What a player notices**
- Auto chess: a double tap on Next round buys nothing. Next round lies over the next page's Buy XP and Reroll, and on a phone the first card too, so a second tap bought XP for 4 gold. The shop looks the same; for a round's first 0.4 s a tap there does nothing.
- Auto chess: a chess engine that dies or goes silent mid-fight is replaced, and the pieces go on choosing real moves. Before, they played simple stand-in moves from then on.
- The Snowman: at 0:00, if our engine server has owed his move or your move's scores for over 5 s, the match ends with no result and no life lost. Before, a server gone silent with under about 60 s left cost you the match. The clock on screen is the same.
- An online boss battle's end page after a reload still says who won and how, with the boss and your pawn. Before, only "Defeat" and a trophy were left.
- Puzzles while you search: "Great!", "Solved!" and the other three words are in the player's language.
- The boss tutorial: coming back to it is quick at every step.

**Measured, before → after** (local, normal CPU speed)
- Double tap on Next round: XP bought in 4 of 4 runs → nothing bought.
- Engine dead mid-fight: a 4.0 s pause, then only stand-in moves → no visible pause. Gone silent: pauses of 4.0 and 8.0 s, then stand-ins → one 4.0 s pause. After both, 31 more looks answered (one run each, 390 px).
- Boss tutorial, dark time on a return at 390 px, one run a step: after the first Lights Out over 25 s → 3.2 s; later Lights Out steps 7 to 10 s → 3.5 s; his entrance 6.6 s → 1.8 s. All 17 places tried now take 1.5 to 4.9 s.
- Snowman, server silent from your move with 50, 40 or 20 s left: lost on time → no result (unit test).

**How:** `SNOWMAN_MATCH.owedMs` and one check in `matchClockEnd` (docs/decisions/2026-12-31-snowman-owed.md); `results` carries an optional `boss`, the view the live messages already send; `AUTOCHESS.newRoundTapMs` (400).

**Lane:** the director's call: it touches a match's outcome and the protocol (one optional field; an old page or server works as before).

**Tests**
- New, each failing on the old code: Auto chess double tap (e2e), engine restart, solved word in six languages (e2e and the languages guard), the tutorial's return, the Snowman owed his move or your scores. The Snowman's slow-server and Last Stand cases guard what stays the same.
- Changed checks, old → new: two Auto chess tests (the reroll price, the whole round) wait 0.4 s before their first buy of round 2. The party time-out (server) and Snowman clock (e2e) tests also check the boss. The tutorial test's fake clock moves on a skip. None removed; no guard test touched.
- App, server and core unit tests: 10494 passed, 4 skipped. Typecheck passes.
- Auto chess, languages-match, boss-result, dungeon-tokens and the boss and town tutorials: phone 128 passed, 6 skipped; computer 40 passed, 5 skipped. Two failed first: the whole-round test (this PR's 0.4 s; fixed, then 4 of 4) and the Snowman clock on a computer (a 12 s wait, the machine overloaded; then 6 of 6 alone).

**Stills:** branch `stills/sweep-others`: the end page after a reload, before and after (390, 1366); the German word at the 8 key sizes.

**Not checked:** a real phone; a live lost party battle after a reload (server test only); the Snowman against the real engine server; `@perf`; frame times in the tutorials.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRuX9y94Jch2Hf1tMWt
