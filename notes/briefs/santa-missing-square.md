# Brief: Santa's missing piece lands on the missing pawn's square, and the scene reads clearly (Dec 20)

**Eric's words (Dec 20, a phone screenshot at move 1 of Santa's fight: his a7 pawn gone, a third black knight on e4):**
"Santa threw the fucking knight in the middle of the board. He's supposed to replace the pawn with it, and it wasn't even clear what
was going on. It should show like, it should take like more of a second to be like, oh, where's my, like, it looks like I'm missing a
piece, but he was kind of like blocking it when he fetched his other piece, so it's just like it looked clunky."

This changes Eric's Dec 17 brief ("throws it onto the board at a random square"): his own call, made now.

## What to build
1. **The rule:** the knight or bishop lands on the missing pawn's own square (`packages/chess/src/bosses/santa.ts` `missingPiece`).
   Keep the existing guards (`landRefused`, `hoopsGuard`); if a pawn's square fails them, pick another of his pawns (by the battle's
   seed, so the server and a solo match still agree). Update the unit tests that pin the old random square. The server's refereed
   Santa match uses the same rules: check `packages/server` agrees (its tests).
2. **The scene** (`packages/app/src/dungeon/holiday/SantaMissing.tsx`, its timings, the intro's `openingSceneMs`):
   - First a clear beat (about 1.5–2 s) with the board showing the pawn's square empty and plainly marked (a soft pulse or outline on
     that square; reuse an existing board mark if one fits) while he says his "where's that missing piece?" line. A player should see
     "he's missing a pawn there" before anything else happens.
   - Then the bag, the reach, the throw, and the piece flies to **that** square.
   - Nothing of Santa (his figure, his bag, the bubble) may cover the board, and above all not the pawn's square, at any point in the
     scene, in any key size. Find what covered it in Eric's play (he says Santa "was kind of like blocking it when he fetched his other
     piece") and fix that cause.
   - The intro gets longer by the beat; keep the solo clock, the server's clock and the screen's in step (`bossIntroTimeline`'s fourth
     argument, as the area page says).
3. Update `docs/areas/dungeon-santa.md` ("His missing piece", "The scene") and add a ~5-line decision note in `docs/decisions/`.

## Checks (boss lane, effort high)
- `node scripts/impact.mjs <files>` first, `--diff` before pushing.
- Typecheck; the chess package's Santa tests; the server tests the impact map stars; `packages/app/test/dungeon-santa*.test.ts`.
- e2e: `e2e/santa.spec.ts` and whatever the impact map stars (update the check that reads the thrown piece's square; list old → new).
- The boss kit: `packages/chess/test/boss-kit.test.ts`, `e2e/boss-smoke.spec.ts` for Santa if it's in there.
- Watch the scene frame by frame (`npm run frames:boss` or your own grabs) on a phone (390 × 844) and a computer: the empty square
  marked, then the throw onto it, nothing covering the board.
- Don't commit images. The director makes the key-size sheet and Eric's still.

## Branch and report
- Branch `claude/santa-missing-square` from main. Push at each real step. Don't open a PR; put the PR body's text in your report (never
  commit a PR body file). Commit messages end only with your session's `Claude-Session:` line, no Co-Authored-By naming a model.
- Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what you built, the cause of the covering, the checks
  you changed (old → new), and anything you weren't sure of. Then end.
- A second helper is adding a two-minion fight to the token maze at the same time (branch `claude/maze-pair`): stay out of
  `packages/app/src/dungeon-tokens/` unless you must.
- Standing security rules: never print env vars, read auth/config files, inspect /proc, force-push, push empty commits, rebase a
  pushed branch, or disable TLS verification. American English everywhere.
