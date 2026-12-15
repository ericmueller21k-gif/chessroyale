# Town: a key tap walks its square even between two frames; the walk test taps (town-street-render:515)

**Why it failed.** `town-street-render.spec.ts:515` failed both tries twice on slow shards. The step at :641 held ArrowDown until a
poll saw (47,27). On a starved runner each poll took 0.4 to 0.7 s, so the pawn ran on to (47,31) before the key came up (the trace's
first read). Two failures came from that: (47,31) at :642, and, when the poll did catch 27, an extra step that turned the camera back
(heading 0 at :645). Holding a key until a poll sees one step can't work on a slow runner. :624 ("waiting:1") was already fixed on main
by 831d28e3, which came after that run's commit cfadc01a.

**The fix (app).** A quick key press can land between two frames, and the app dropped it, so the tap walked nothing (1 in 10 presses,
locally, on main). Now a press counts as held until the key walk has looked at it (`arrows.ts` `fresh`, spent in `keyWalk`'s
`start`). A tap always walks one square, as Eric asked on Nov 17. Held keys and the finger's run behave as before. ShopRoom drops a
press made while a room holds you (`keysSeen`), so it doesn't walk once the room lets go.

**Player-visible.** A very quick arrow tap (or one during a long frame) now walks its square instead of nothing. No new text.

**Changed checks (old → new)**
- town-street-render.spec.ts:636-645: hold ArrowDown until the poll sees the step → `keyboard.press("ArrowDown")`, then the poll;
  added: after the second tap and 1.2 s, the pawn is still on (47,27) ("one square for one tap"). The heading checks are unchanged.
- town-arrows.test.ts, new: "a tap pressed and let go between two frames walks exactly one square" (fails on main), and "a run turned
  mid-step and let go stops after that step" (guards the finger's run).
- No guard test of docs/rules/eric.md changed.

**Proof (local, 4 cores, the town segment of :515 as a scratch spec, phone, 2 workers)**
- Main's app, 4 busy loops: hold-until-seen 0/10 (heading 0, the :645 failure). Key presses 10/10.
- Main's app, no load: key presses 9/10 (one press walked nothing).
- This branch: key presses 20/20 with no load and 10/10 with 4 busy loops.
- The whole :515 test on this branch with 4 busy loops at the browsers' nice +10: 10/10, about 3.5 min a test (CI's slow shards took
  1 to 1.4). With the loops at nice 0 (browsers starved far past CI): 8/10. Both failures came before any key input: :604 (a tap walk
  one square short in 5 s) and :597 (the lost context's colors not back in 15 s).
- Unit: app 3687/3687; typecheck clean.

Docs: town-square.md "Arrow keys" (+1 line); docs/decisions/2026-12-14-key-tap-between-frames.md.
Lane: targeted (town input logic). ShopRoom.tsx is a shared foundation, so the PR's e2e run covers every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtggvMZLpjsrTwcT6s
