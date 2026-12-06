## Audit job E: the town's clipped ground, the promotion picker, the town's resize, boss music memory

**Lane: targeted** (the board, the town's drawing and frame loop, the music; no stored data or protocol). Branch
`claude/audit-e-board-town`, from main at `1f5cc132`. The pass-3 audit's section E (`notes/audit-pass3-triage.md` on
`claude/director-notes`): items 38, 39, 44 and 45, all still real on main (#1296, the town's round 3, touched none of them). One
commit an item (39 has two small follow-ups), each with a test that fails before it. Decision note: `docs/decisions/2026-12-06-audit-e.md`.

- **38, broken ground at the screen's edges** (`town/paint-gl.ts` `GLCtx.quads`). The scratch polygon was read once before the loop,
  but the clip swaps its two buffers once an edge and stops early on a quad wholly outside one: a later quad crossing the clip was then
  drawn from stale corners. It's read inside the branch now. Only `quads` had this; the strokes already read it inside their loop.
  `GLCtx` is exported for its test.
- **39, the promotion picker stuck over later turns** (`board/OwnBoard.tsx`, `board/logic.ts`). It now shows only where the board
  stood as it opened (the position, and whether you may move: `promoAt`, `promoNow`) and is forgotten when that changes, as the dark
  square already is. Escape or a tap on the board around its pieces cancels it. Tapping it on a real board showed the pawn stayed on
  its last square after a cancel, and the board took no moves; a cancel now puts the pawn back (13152d2). **The call:** a premove's
  picker closes too when the other side moves, since its position is gone and you then move for real.
- **44, "the roof … isn't baked"** (`town/Town.tsx`). The ResizeObserver drew under the loading card, while refilling after a lost
  context and inside a building entered directly. It now draws only when `drawable()` (alive, not failed, loaded, not refilling, not
  inside a building), which the frame loop's `run` gate now shares. A held, squeezed or hidden town still draws on a resize, so its
  picture never shows blank.
- **45, about 45 MB a theme kept on a phone** (`sound.ts`, `music.ts`). A decode that finishes after its file was let go is handed to
  whoever asked but not kept (`loadFile`). A theme let go while its intro decodes doesn't go on to decode its loop (`loadTheme`, a
  count of each theme's let-gos). The theme `roomMusicLoad` or a battle's `next` loaded goes through `forgetTheme` when another
  replaces it; `forgetTheme` still keeps one in use.
- Docs: the decision note; `docs/areas/board.md` (the picker), `bosses.md` (music), `town-square.md` (a resize).

**What players see:**
- The town's ground and its tables' boards no longer break up at the screen's edges after a piece of ground leaves the screen.
- The promotion picker closes when the position changes or your turn ends, so a later tap can't play a stale promotion. Escape or a
  tap on the board around its four pieces cancels it, and the pawn goes back.
- The town no longer fails to load when the iOS address bar or the town chat's keyboard resizes it under the loading card.
- Boss music: no visible change. A phone keeps one boss theme decoded instead of collecting them.

**Checks changed (old → new):**
- `e2e/town-street-load.spec.ts`, the loading screen's test: new step, the page resized twice under the loading card (no error). Before
  the fix the load never finished ("Building the town…" for 40 s); after, the test passes (1.0 min).
- New unit tests: `app/test/town-gl-quads.test.ts` (a quad crossing the clip after one wholly outside it); `board-logic.test.ts` "the
  promotion picker closes when the board moves on"; `sound-return.test.ts` "a recorded file let go while it decodes"
  (`decodedFilesNow`, a test reader added to sound.ts); three in `music.test.ts` "a boss's room" (let go while its intro decodes,
  another door's theme, a battle's next said again). Each failed before its fix.
- No check removed or loosened; no guard test in `docs/rules/eric.md` touched. `keydown-layout-effect.test.ts` caught the picker's
  Escape listener in a `useEffect`; it's in a layout effect now (a3048db).

**Run here:** typecheck (all packages); `packages/app` unit tests from the root (243 files, 3,477 tests); e2e, phone:
`town-street-load.spec.ts` "the town's loading screen" (passed; failed on the old code), `grex.spec.ts:73` (Grex's music),
`recluse.spec.ts:936` (his child form, which uses `next`), `zebra-home.spec.ts` (room music, 2 tests): 4 passed. The picker by real
taps (iPhone 13 emulation, the board mounted alone in a throwaway page): open, Escape and reopen, a tap around the pieces and reopen, a
new position closes it and a tap where the queen was plays nothing, the board stopping closes it for good, a pick plays its piece.
Town stills after a resize: the ground and the tables' boards at the screen's edges draw cleanly. Stills in `stills/audit-e/`
(untracked). OwnBoard is a shared foundation, so the PR's e2e runs every spec. Frame rate not measured: no drawing or frame-loop cost
changed (38 reads one buffer in a branch; 44 adds one check per resize). Head a3048db.
