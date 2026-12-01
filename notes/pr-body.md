## Our own chess pieces

Eric, Dec 1: "Why don't we just make our own chess pieces? ... They should look similar to the ones we have now."

**What changed**
- A new set drawn from scratch by one script, `scripts/pieces/build.mjs`: the twelve (`board/pieces/hunchess/`), Alfil's
  elephants and Don Dough's gold pieces on our new bases, and the autochess stars' shapes (`pieceShapes.ts`). Staunton shapes in
  our own lines: a two-step plinth under the knight, bishop and rook, a two-eared knight with a mane, a slanted mitre cut.
  After Eric's notes on sheet 1: one pawn shape for both colors on today's proportions (with our foot rim), and the queen
  and king on today's silhouettes with our own bands, ball sizes and a solid flared cross (sheet 2, Eric's pick, less the white
  king's lobe rims and the line where the queen's points meet her body; Eric approved this as sheet 5). Same 45 box and weight (ink within about 10% of the old set's).
- The cburnett set is deleted; every user (board CSS, Colosseum, styles' shapes, the items' and town's pawn, the king key,
  star spots) wired to ours. The pawn keeps the item anchors exactly (head, neck 34, foot 39.5), so no hat, ride or tag moves.
- Credits: `LICENSE.txt`/`SOURCES.md` rewritten (HunChess LLC), `public/licenses/pieces.txt` deleted, the FAQ credit and the
  third-party notice line changed, LICENSES.md and chess/data/SOURCES.md rows removed; after the Handbook (#1118) merged: the
  credit in `internal/faq-content.ts` (and `docs/internal/handbook.md`), and the players' Handbook `CREDITS` "(sounds, fonts, libraries)".

**Player-visible:** every piece's drawing (board, mini pieces, Colosseum, town and avatar pawn, the key). Nothing moves.

**Checks:** `pieces.test.ts` rewritten (old: the cburnett files' SHA-1s and the BSD notice; new: every piece file equals the
script's output, the pawn outline matches `PAWN_PATH` in Items/town, no cburnett or Burnett credit left). Three tests
(boss-challenge, shop-folio, shop-hollow) read the pawn's base from `PAWN_BASE` instead of parsing the old path. `handbook.test.ts`: no longer expects "Colin M.L. Burnett" and
"/licenses/pieces.txt" in third-party.txt; now checks neither is in it or in `CREDITS`. Tiger's
`QUEEN_ART` stays 0.772 (ours measures 0.793, within the balloon e2e's 10%; changing it would move the pump's bar).
Typecheck, all app unit tests (3264), `alfil` Tusks and Tiger's balloon e2e (phone), `frames:boss` (clean, 6 frames).
CI runs the full suite (pieces.css is a shared foundation).

**Stills:** `stills/own-pieces`: `pieces-sheet-5.png` (the final set, Eric's OK; sheets 1 to 4 were the earlier rounds), today's beside ours, 3 sizes, a phone board light/dark) and
`pieces-wired-5.png` (the final set from the wired build, with the app's board). Lane: targeted (drawings). Eric approved the set (sheet 5).
