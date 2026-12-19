# Brief: the maze's camera always follows your pawn (Dec 19)

**Eric's words (Dec 19, on his phone in the Holiday Dungeon, /dungeon-tokens):**
1. With his pawn at the bend onto the ice and the path running west, tall spruces hid nearly everything: "How am I supposed to see
   what's going on here? ... it needs to go by the tiles and see, like, by this tile it should be shifting the screen so I can see
   what's happening ... I can barely see where I'm going now."
2. A second shot: his pawn at the screen's bottom-left, half under the token bar, the camera looking up the path at the queen's lit
   tiles: "Why shouldn't we just make it so that you're always like centered? So even when you move one tile, the screen moves one
   tile. Like that way, your point of your like focal point always stays the same where your guy moves. That's more immersive and
   makes way more sense and makes it easier too."

## What to build
- The camera keeps your pawn at one fixed spot on the screen (centered across; down the screen wherever reads best above the token
  bar, the same spot in every key size). Every step of a walk moves the view with it, tile by tile, smoothly (the walk's own pace).
- No more easing toward a token's glowing tiles (`FRAME_X`/`FRAME_BACK` in `packages/app/src/dungeon-tokens/world.ts` and whatever
  sets `sc.cam` in `DungeonTokens.tsx`). Lit tiles out of view are fine: you see them by moving. The cutscenes that move the camera
  on purpose (a minion's walk-up, Santa's arrival, the blizzard) keep working as they do now unless they depend on the old framing;
  say what you did with each.
- Trees must not hide the path near you. With the focus always on your pawn, `CUT_BACK` already drops the trees between the camera and
  you; check the case in Eric's shot 1 (the path turning sideways onto the ice, from a bend): no tree may cover a path tile within about
  3 tiles of your pawn on screen. Fix the cause in the simplest way (e.g. lower or leave out a tree whose picture covers a near path
  tile, or extend `treeOf`'s low trees to sideways paths), not a per-frame fade, unless that's truly cheaper. Record the call in a
  ~5-line decision note in `docs/decisions/`.
- Phone-first: check 360 × 640 and 390 × 844 above all.

## Checks (targeted lane, effort high)
- `node scripts/impact.mjs <files>` first, `--diff` before pushing.
- Typecheck, `packages/app/test/dungeon-*.test.ts`, and the dungeon e2e specs the impact map stars (`e2e/dungeon-tokens.spec.ts`,
  `e2e/dungeon-gate.spec.ts`, `e2e/dungeon-santa-arrival.spec.ts`). Update any check that assumed the old framing, and list each
  change old → new for the PR.
- Frame rate: this changes the maze's drawing, so run its `@perf` spec(s) (`npx playwright test --grep @perf --project phone`, under
  `flock /tmp/e2e.lock`) and give the numbers vs main.
- Watch a few walks frame by frame (the lessons: `npm run frames:boss` style, or your own frame grabs): a rook slide, a knight jump,
  the bend onto the ice. Look at your stills of the same spots as Eric's two shots.
- Update `docs/areas/dungeon-tokens.md` (its camera and trees lines) in the same branch.
- Don't commit images. The director makes the key-size sheet and Eric's still from your branch.

## Branch and report
- Branch `claude/maze-camera` from main. Push at each real step. Don't open a PR; put the PR body's text in your report (never commit
  a PR body file). Commit messages end only with your session's `Claude-Session:` line, no Co-Authored-By naming a model.
- Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what you built and why that way, the perf numbers,
  the checks you changed, and anything you weren't sure of. Then end.
- Note: PR #1571 (claude/dungeon-no-again) changes `DUNGEON_TOKENS.reveal` 4 → 1 and the fight's results; don't touch those.
- Standing security rules: never print env vars, read auth/config files, inspect /proc, force-push, push empty commits, rebase a
  pushed branch, or disable TLS verification. American English everywhere.
