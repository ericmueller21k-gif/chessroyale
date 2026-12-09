# The town lags after a tower floor's "Back to town" (#1333, the world engine)

**Eric (Dec 8):** "it's super laggy. For like 10 seconds, my [pawn] walks... literally like 5 frames per second... Hitting back to
tower doesn't bring the same... loading bar if you're already in the battle tower. So we need to make sure that loading bar for the
town is still happening when you hit like back to battle tower... I can tell that it's like loading everything in the background."
**Dec 9: it was his gaming PC** (a strong Windows desktop, so not a slow device). He was on the preview (#1333's build).
Our earlier try didn't reproduce it here: 60 fps once the room showed, on swiftshader in Linux.

**Job (Opus, high: the engine's load and lifecycle, timing, phone and computer):**
1. Trace the path: a tower floor's result → its "Back to town" (App.tsx `townReturn`, the tower room) and what the 3D town does then:
   does it load fresh, skip the load card, build or upload or compile while you already walk? List every piece of work that runs
   after the room shows, with its time (`town/load-steps.ts`, `Engine.warmUp`, the picture service, `Town3D.between`).
2. A lead to check, not a conclusion: on Windows, Chrome draws WebGL through ANGLE on D3D11, where each shader program's first use
   compiles HLSL, often 100+ ms each, far slower than swiftshader. If any program (the room's, the town's, a ride's, a figure's) is
   first used outside the warm-up under the card, that is seconds of stalls on Eric's PC that we never see here. Use
   `KHR_parallel_shader_compile` (poll `COMPLETION_STATUS_KHR`) where it helps.
3. **Eric's fix:** "Back to town" from a tower floor (and any way back into the town that loads it) shows the same load card and bar
   as the first visit, and the town shows only once everything it needs is loaded, uploaded and compiled. No work that can stall a
   frame runs after the card goes. If the town is still alive and fully warm, the card may pass quickly, but never skip work.
4. Add a readout to `/town?report` (it exists): the longest frames in the first 10 s after the card goes, and any program compiled
   after it. That's what Eric will send from his PC.
5. Prove it: an e2e check in an existing spec that goes floor → result → Back to town and asserts the card shows and no program
   compiles after it (it fails before the fix); typecheck; the unit tests you touch; `@perf` "Chess Town" on phone once.
   Key sizes sheet of the card on the way back (`node scripts/key-sizes.mjs`), one still.
6. A decision note of about five lines in docs/decisions/; the town page updated; this round's body lines in notes/pr-body.md
   (at most 20 lines, checks changed old → new).

Branch: claude/world-engine (pull first; push there). Push work in progress at each real step. Commits end only with the
`Claude-Session:` line, no Co-Authored-By. Don't open a PR. **#1333 is not merged until Eric says go.** When done,
send_message the director (session_01JuCWRuPpvjpkJLcU3sM3cR) with the head and a short summary, then stop. American English.
