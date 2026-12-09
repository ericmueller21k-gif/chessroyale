# #1333: town-ranked.spec.ts:108 failed both tries on 2cff0871 (phone)

Run 48210818365, shard 7 of 15. It passed on e714f040 (the run before), so suspect this round first: the back-to-tower work
(8f22f96c..3b50c57d: `town/tower-ahead.ts`, the load card on ways back into a room, ShopRoom `underCard`, the card held until
frames settle with no 1 s cap, `Engine.warmUp` now `compileAsync`). **#1333 merges only on Eric's go.**

- Try 1 (3.2 min): town-ranked.spec.ts:79 (in `rankedAt`, called from :131): the table card's "Ranked" click was done, then
  "waiting for scheduled navigations to finish" ran out at 15 s.
- Retry (5.1 min): test time (300 s) ran out on `/1v1/F4F7Y?sky=day&debug&townroom=…&pool=…`; the page still answered.
Pull both traces from the run's e2e-results artifact (shard 7) first, and compare with the same test on e714f040's run 48152575457.

**Job (Opus, high: the engine's load and lifecycle, ranked's way in and out of the town):**
1. Find the cause in the traces. Likely leads to check: a ranked game's "Back to town" (or the 1v1's way out) now waiting on a card
   that never comes down (frames "settling" never reached, `compileAsync` never resolving, a lost context); the Ranked click starting
   a navigation that a new load step holds.
2. Fix the cause (in the game if the game is wrong; no longer waits in the test unless the trace shows only slowness).
3. Prove it: that test ×5 on phone under the shared e2e lock; the two `battle-tower.spec.ts` tests this round added; typecheck.
4. About five lines in docs/decisions/ (or added to 2026-12-09-back-to-tower-card.md if it's that change's bug); this round's body
   lines in notes/pr-body.md (at most 10).

Branch: claude/world-engine (pull first; push there). Push work in progress at each real step. Commits end only with the
`Claude-Session:` line, no Co-Authored-By. Don't open a PR. When done, send_message the director
(session_01JuCWRuPpvjpkJLcU3sM3cR) with the head and a short summary, then stop. American English.
