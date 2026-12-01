# The chess pieces: where each file comes from

Every piece the game draws is **HunChess's own** (Dec 1, 2026: Eric, "Why are we using someone else's if we're going to be our
own chess website?"). One script draws them all: `scripts/pieces/build.mjs` (`node scripts/pieces/build.mjs` rewrites every
file below and `packages/app/src/autochess/pieceShapes.ts`; `packages/app/test/pieces.test.ts` holds the files to it, so
change the script, never a file by hand). Copyright HunChess LLC: `LICENSE.txt`. No third-party notice is needed.

Drawn by `pieces.css` (`piece.<color>.<kind>`), inlined into the stylesheet by the build.

## The set (`hunchess/<w|b><p|n|b|r|q|k>.svg`)

Classic Staunton shapes in our own lines, on the 45 x 45 box the board has always used, about the same size and weight
as the set they replaced (Colin M.L. Burnett's "cburnett" set, Oct 12 to Dec 1, 2026), so nothing on a board moves:

- every piece but the pawn stands on the same two-step round plinth (a foot and a ring);
- the pawn: a ball on a flat collar over a flared body. Its head, neck and foot are where every item, ride and town tag
  expects them (head center 22.5, 13, radius 4; neck y 15.4; foot y 39.5). `components/Items.tsx` and `town/render.ts`
  carry its outline as `PAWN_PATH`;
- the knight: a horse's head and neck with two ears and a mane, facing left, on the plinth;
- the bishop: a slim mitre with a slanted cut and a ball on top, on a collar and a waisted stem;
- the rook: a waisted tower under a flared parapet with three merlons;
- the queen: a five-pointed coronet with an orb, over a band and a waisted body;
- the king: a domed crown with ribs and a solid cross, over the same band and body.

White: white fill, black outline, black details. Black: black fill, black outline, details in light gray (`#ececec`), as
the game has always drawn them; a black piece's plinth steps are drawn in the same gray so they read.

## Alfil's elephant (`alfil/elephant-<white|black>.svg`)

Alfil's elephants (bishops in every way: `piece.bishop.elephant`): the bishop's plinth, stem and collar, and an
elephant's (a mammoth's) head in profile, drawn for HunChess (Oct 17, 2026; design A, Eric's pick, without its
forehead cap). On our own bishop's base since Dec 1.

## Don Dough's gold pieces (`zebra/gold-<q|r|b|n><l|d>.svg`)

Gold Plate (`piece.<kind>.gold`): our queen, rook, bishop and knight in gold (Nov 11, 2026; our own drawings since Dec 1).
White's set bright gold with a dark brown outline; black's antique gold, its black outline kept, its details pale gold.
