# #1333 (world engine): town.spec.ts:1502 "rides…" failed on both tries (phone)

Run 48140549196, shard 3 of 15, head c56dd3ac (main merged in at d1939782). The previous full run (e885ab02) passed this test.
Since then only main's tower/shop/tickets changes and the load-bar notes came in; nothing in rides or the engine changed.
**Do not merge anything; #1333 merges only on Eric's go.**

- Try 1 (1.3 min): town.spec.ts:1664, the others' rides poll (30 s): `rider-2` (cheetah-shoes) is there, `rider-1` ("Moony",
  moon-ride, pearl, stepMs 200) is missing entirely from `rideNow(page).others`, not just unready.
- Retry (3.1 min, test timeout 180 s): stuck at :1798, `canvas.town-canvas` never found after `page.goto("/town?sky=day")` with the
  birdie-train ride worn; the page was still answering (not a renderer hang).
Pull the traces from the run's e2e-results artifact for shard 3 first.

**Job (Opus, high: the 3D engine's figures and load, timing on CI's software GL):**
1. Find the cause of each failure from the traces and the code (`town/engine3d.ts`, `world/`, the rides code, `__townPlayer`, `rideNow`).
   Is rider-1 dropped (a race when two players are added back to back? the moon-ride's look?), or slow? Is the retry's missing canvas
   the load card still up when time ran out (load time with a ride worn), or a real stall?
2. Fix the cause in the game if the game is wrong; if only the test's budget is wrong, fix the test the way the glide fix did
   (docs/decisions/2026-12-08-glide-budget.md) and keep what it guards.
3. Prove it: that test ×10 on phone under the shared e2e lock, typecheck, and the unit tests you touched. Nothing else.
4. A decision note of about five lines in docs/decisions/. Add a "Checks changed" line, if any, to the #1333 body via notes/pr-body.md
   (only this round's lines, at most 20).

Branch: claude/world-engine (push there; pull first). Push work in progress at each real step. Commits end only with the
`Claude-Session:` line, no Co-Authored-By. Don't open a PR; send_message the director (session_01JuCWRuPpvjpkJLcU3sM3cR)
with the head and a short summary, then stop. American English.
