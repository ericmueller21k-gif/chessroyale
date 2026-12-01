# Our own chess pieces (Opus, high, about 2 hours; the `characters` lane; drawings: targeted + frames)

**Eric, Dec 1:** "Why don't we just make our own chess pieces? chess.com uses their own. Why are we using someone else's if we're going to
be our own chess website? That's kind of embarrassing. They should look similar to the ones we have now, but there's nothing proprietary
about chess pieces as long as they're slightly different."

Today: the "cburnett" set (Colin M.L. Burnett, BSD), `packages/app/src/board/pieces/cburnett/*.svg`, drawn by `board/pieces.css`
(`piece.<color>.<kind>`, inlined by the build); `SOURCES.md` and `LICENSE.txt` beside them; Alfil's elephant (`pieces/alfil`) is drawn on
the cburnett bishop's base; `pieces/zebra` too. Read `CLAUDE.md`, `.claude/LESSONS.md` (watch any board change frame by frame:
`npm run frames:boss`), `docs/areas/` for the board.

**The job:**
1. **Draw a new set from scratch**, ours: 12 SVGs (white and black: pawn, knight, bishop, rook, queen, king) on the same 45×45 box and
   the same visual weight, so every board, size and layout stays put. The classic Staunton shapes players read instantly, close in feel
   to today's, but our own lines (not traced or edited from cburnett: new paths, our proportions and details: e.g. the knight's head,
   the bishop's cut, the crowns). Crisp from the smallest board square (the town's tables, the vote board's mini pieces, the profile)
   to a computer's largest. Black pieces' light details as today's game draws them (light gray, not pure white).
2. **Alfil's elephant and the zebra pieces** redrawn on our new bases the same way, so no cburnett line remains anywhere.
3. **A sheet for Eric first:** every piece, both colors, today's next to ours, at three sizes, and a board in the start position on
   phone, light and dark mode. Push it to `stills/own-pieces`; then wire the set in on your branch (the PR is held for Eric's OK on the
   sheet; the director sends it).
4. **Wire it:** `pieces.css` (and anything else that loads cburnett), delete the cburnett files, `LICENSE.txt`/`SOURCES.md` rewritten
   (ours, HunChess LLC), the piece line removed from `public/licenses/third-party.txt` and `public/licenses/pieces.txt` deleted (and any
   credit naming Burnett, unless the Handbook job, branch `claude/handbook`, still has it: leave that line to it and say so).

**Prove it:** `npm run frames:boss` (one move, phone) with the new set; the board's e2e that read piece pictures (grep `piece.`, `cburnett`
in `e2e/`), the boss kit's visual checks if any; typecheck. Stills: the sheet, then the same sheet from the wired build. Frame rate
untouched (same draw path, SVGs inlined as today).

**Finish:** push to `claude/own-pieces`; decision note (about five lines); PR body to `notes/pr-body.md` on your branch (under 30 lines).
Don't open the PR or wait on CI. Commits end with only `Claude-Session: <your session URL>`, no model name. American English.
