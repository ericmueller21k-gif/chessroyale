# The whole held item on every ride (Eric, Dec 29: "1, 2, 3, and 4 are fine", with picture 2)

Read first: `rules-common.md`, `docs/rules/eric.md` (figures, "your pawn", rides), `.claude/LESSONS.md`, the item and ride parts of the area pages.
**What he approved:** `notes/briefs/pics/todo-rides-for-eric.jpg` (eight rides, today and new). On a ride, a held item is cut at a fixed line, so a briefcase on
Boingo's Pogo or the Shopping Cart loses its bottom half. New: the item draws whole, and only the ride's own body in front hides any of it.

- Every ride with every held item, all four views where the figure turns, in every place a ridden pawn shows: beside the board, home, locker, shop previews,
  town, tower, dungeon, end pages, crates, profile. Find them in code; list them in the PR body.
- The figure, the ride and the item keep their size and place. An item may reach over the board or a menu, never be cut by the page's edge, and never cover words, buttons or numbers.
- The Chimney goes with it: its held items had the same cut (see `docs/decisions` of Dec 24 on items worn, #1807).
- Prefer removing the cut to adding per-ride numbers. Town pawns are pictures made ahead (`town/picture-service.ts`): their frame must have room for the whole item.
- A guard test that would need a change (`pawn-size`, `battle-tower`'s shapes test, `boss-side`, `town-tags`): stop and message me with its name, old and new check.

**Hand-off:** branch `claude/rides-whole-item`; one sheet of every ride with three items (briefcase, umbrella, the longest one), before and after, plus key-size sheets of beside
the board and home (stills on `stills/rides-whole-item`, never in the branch); one decision note (at most 250 words); PR body (at most 40 lines) as
`notes/pr-body-rides-whole-item.md` on claude/director-notes; the full sha to me. Targeted lane: I open the PR.
