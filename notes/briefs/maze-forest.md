# The token maze: a real forest, and a phone camera that fills the screen

Effort: high (drawing, the camera, frame time on a phone). Lane: targeted (screens; drawing). Branch: `claude/maze-forest` from origin/main.

**Eric, Dec 18** (on stills of /dungeon-tokens, phone 390×844 next to computer 1920×1080): "why does this look like shit? I was envisioning
... a more actual immersive looking feel ... these trees look horrendous ... bigger trees replacing these, as tall as the eye can see, and
then that way it feels like you're actually running through ... it needs to look more like a forest." Earlier the same day he asked
whether phones should be framed differently from computers ("I don't think it should be kind of the same as the desktop").

What's wrong today: the woods are a few rows of small pixel trees the town uses, with gaps you see snow through, a wide sky and the far
horizon above them, and a plain checker floor. On a phone the same camera is squeezed in: a small pawn mid-screen, a third of empty sky on
top, a third of empty snow below, the queen's path a thin strip.

**Goal.** Walking the maze feels like running through a deep winter forest:
- Trees much taller than a tile (several tiles high), packed so the woods read as solid walls on each side of the path; rows behind rows,
  fading into fog, so you never see past the woods or a bare horizon. The sky shows only as a strip above the path, if at all.
- The camera lower and closer behind your pawn, looking down the path ahead (still locked: no zoom). Trees between the camera and your
  pawn must never hide the pawn, the glowing tiles or a minion: fade or drop the nearest ones.
- Phones framed for a tall screen: your pawn low on the screen, the path ahead filling it, nothing wasted top or bottom. Computers keep a
  wider view. The tray, the minimap, the line and the buttons keep their size and place (Eric's rules: nothing hidden, nothing shifts).
- The glowing tiles you can tap must still be on screen and tappable (`docs/areas/dungeon-tokens.md` notes a slide's far tiles can fall off
  a phone's screen; don't make that worse; better if fixed).

**How.** Read CLAUDE.md, `docs/areas/dungeon-tokens.md`, the town square's page (the 3D engine `world/engine.ts` is shared with the town:
don't change how the town looks), `.claude/LESSONS.md`, `docs/rules/eric.md`. `node scripts/impact.mjs` first. Simple beats flashy (Eric,
Oct 14): reuse the engine's sprites and fog; a taller tree sprite (or stacked/scaled ones) drawn in the same pixel style is fine. No new
per-frame work that costs a phone; the minimap stays out of the frame loop.

**Mockup first.** Before finishing, push stills of the new look and send the director a short note with their paths on the branch: phone
390×844 and computer 1920×1080 side by side, at the start and with the queen picked (the director's stills used `/dungeon-tokens`, a fresh
run, `deviceScaleFactor: 2`). Then finish: every key size (`node scripts/key-sizes.mjs`, add a scene if needed), the `@perf` maze spec on
a slowed phone (`npx playwright test --grep @perf --project phone`, the maze test) within its budget, `e2e/dungeon-tokens.spec.ts`
passing, the area page updated, a five-line decision note.

**Report** with send_message to the director (session_01JuCWRsjucXVmvWfxQAC7Dn): branch, head sha, the stills' paths, the perf numbers
before/after, and a short PR body (what changed, player-visible, checks changed old → new).

**Don't.** Change the town's look, the maze's rules or layout, or other dungeon screens (Duet's lane); edit a guard test in
`docs/rules/eric.md` without saying so; open PRs; wait on CI; force-push; print env vars or read auth files. Commits end only with your
`Claude-Session:` line. American English.
Local note: if Playwright's pinned headless shell (1194) is missing, point PLAYWRIGHT_BROWSERS_PATH at a folder whose
chromium_headless_shell-1194/chrome-linux/headless_shell links to /opt's 1243 binary.
