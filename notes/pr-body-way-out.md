# Honest players get out of the 1 v 1 silent pool sooner

Nothing a player reads, sees or waits for changes. Players moved to the silent pool by mistake get their normal opponents back sooner.

**What changed**
- **A second way out** (`FAIRPLAY.anticheat.release.odds`, on): a moved player's pool games are also read the way the two-game rule reads them, won positions included. The rule before it still works beside it, and everybody it lets out still gets out.
- **Nothing unread slips by:** a pool game with a number missing holds the new way out. A pool game that has ended but isn't settled holds both, up to 48 hours for each game (`release.settleHours`).
- A player's second pooling, a crowd's or a person's pooling, and a locked player still wait for a person or their own rule.

**The proof.** The rule and 28 pass marks were written first, then read once on people nobody had tuned on. All 28 passed (`WAY-OUT-PASS.md`, `way-out-246.txt`).

| Out within 10 / 20 pool games | Before | After |
|---|---|---|
| Honest: everybody (211 people) | 83 / 97% | 97 / 99% |
| Honest: the tenth likeliest to be moved by mistake (21 people) | 79 / 95% | 95 / 100% |
| That tenth, on half-length games | 62 / 89% | 76 / 93% |
| An engine on 3 moves in 10 | 15 / 47% | 27 / 54% |
| The best move always; any of the top 3 | 0 / 0%; 0.2 / 0.5% | the same |

**Limits**
- The 246 people had 2 improvers and nobody prepared or titled, so this says little about them. The likeliest tenth is only 21 people.
- About half of those on an engine for 3 moves in 10 get out by either rule. They are seldom moved in the first place.
- Five short games thrown with a plain mistake each also pass. Nobody is told they're in the pool, and a second pooling goes to a person.
- A pool game that settles with no numbers at all (our program down for a day, neither device sending) is still never read. That's its own job.
- One pass mark was loosened before the read, because luck alone could fail it. The old mark passed too.

**Changed checks:** none. Added: 7 tests in `decide.test.ts`, 2 in `fairplay-duel-detection.test.ts`.

**Tests:** at f199a4594 the typecheck and all unit tests pass (core, anticheat, sim, server, app), and `anticheat-v1.spec` on desktop with the setting on (its 4 long tests not run). The live rule let everybody out at the same game as the measured one in 12,732 stays. Merged with #2028, the server typecheck and 421 pool, duel and pricing tests pass.

**Lane:** full. Reviewed (`review/way-out`: ship after fixes, all fixed, then ship). Turning the setting on came after that review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsLn4mrfQC3WuwpS3V
