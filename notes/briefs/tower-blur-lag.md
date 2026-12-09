# The tower lobby on Eric's gaming PC: the pawn and its ride drawn blurry, and 10 s at 5 fps (#1333 preview, Dec 8, 10:10 p.m.)

Eric (Windows, Chrome, gaming PC, window about 2000 px wide; preview at 2cff0871): "It just loaded me in here... I can tell right
away that something got changed here. I want to know why this stuff is loading at such poor quality all of a sudden, and why this
was done without my permission when I said that the pawn should always be sharp... this loaded incredibly slow... like 10 seconds
at 5 frames per second." Stills on claude/director-notes: `notes/assets/tower-blur/eric-room.webp`, `eric-pawn-close.png`.
What they show: the tower lobby (Clerk, Shop, Best Floors) after a load into it; the room's art is crisp, but **your pawn and its
Grasshopper ride are smoothed** (soft, blurred edges: bilinear scaling of small frames), and the chat is cut off at the right.
**#1333 merges only on Eric's go.**

**Job (Opus, high: drawing, rendering and the engine's load; read docs/areas/town-square.md, battle-tower.md, `.claude/LESSONS.md`):**
1. **The blur.** Find what draws the pawn and ride soft in a room. Leads, not conclusions: the quiet load (`town/tower-ahead.ts`,
   today) composing the pawn's and ride's frames while the result screen shows, at that screen's size or pixel ratio, then drawn
   scaled up; `kit/draw.ts` turning smoothing on below 1.5x; `TOWN_ASKED.back2d` ("rooms 2D"); the room's `DPR`. Compare with
   e714f040 (before the back-to-tower round) and with main, at 2000 × 1090 and 1920 × 1080, DPR 1 and 1.25, arriving both ways
   (a refresh into the room; a floor's result → Back). Fix the cause: **your pawn and every figure are always drawn sharp**, at the
   screen's own pixels, nearest sampling, never smoothed up (Eric's rule; add it to docs/rules/eric.md with its guard test, which
   Eric has now asked for).
2. **The lag.** 10 s at 5 fps after loading into the room, on a strong PC. Find what runs then (a load into the room on refresh, the
   last-spot entry, frames composed one job a frame, `compileAsync`, the 2D rooms backend, anything software-drawn). Eric will send
   `/town?report` from that PC (its "After the card" lines and the backend line): use it when it comes, but don't wait for it to start.
3. Prove it: a check in an existing spec that reads the pawn's and the ride's drawn pixels in the tower lobby (both ways in) and
   fails when they're smoothed (edge pixels between the outline and the fill); it fails before the fix. The frame report's longest
   frames after the room shows, before and after. Typecheck; unit tests you touch; key-sizes sheet of the lobby with the pawn
   (`node scripts/key-sizes.mjs`), plus a close crop at 2000 px; stills to `reports/screenshots/tower-blur/` (I move them off).
4. About five lines in docs/decisions/; the pages updated; this round's body lines in notes/pr-body.md (at most 20).

Branch: claude/world-engine (pull first; push there). Push work in progress at each real step. Commits end only with the
`Claude-Session:` line, no Co-Authored-By. Don't open a PR. When done, send_message the director
(session_01JuCWRuPpvjpkJLcU3sM3cR) with the head and a short summary, then stop. American English.
