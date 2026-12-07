# Tower shop v2, phase C: Crystal Ball and best-move tickets (Opus, xhigh, alone)

Phases A (#1316) and B (#1318) are merged. Read `notes/briefs/tower-shop-v2-build.md` (the whole build; you do phase C), the design
`docs/ideas/tower-shop-v2.md` (now on main: "Crystal Ball (engine lines) and fair play", "Best-move tickets", "Tickets"), and phase B's
reviews for what's built: `notes/review-tower-shop-v2-b.md`, `notes/delta-review-tower-shop-v2-b.md` (all on `claude/director-notes`).
Branch `claude/tower-shop-v2-c` from origin/main.

## Phase C
1. **Crystal Ball** (`crystal-ball`): the God King shows the 3 best lines right now, reusing the 50 v 50 power-up's arrows and numbers
   (`showHints`, `powerUp`). The server decides: solo through `POST /api/tower/item/use` with the ply, a party through the room's item
   message; spent once; a helped ply written to the floor's record. At most 3 engine-helped moves a game (`helpedMax: 3`), whatever is
   sent. Kept out of fair play's signals (helped plies are left out like the God King's own moves), and no best-move ticket for a helped
   move. In a party only the member who used it sees its lines. Hold 1. Tested against a party and solo, and the cap tested from a client
   that sends more.
2. **Best-move tickets:** +1 per best move on a won floor, at most 3 a floor, by the design's four rules (gap `TOWER_SHOP.bestMove.gap`,
   not a recapture or out of check or a decided game, not a power turn, a Crystal Ball move or the God King's move). The judge's own
   scores decide; the server pays at most 3 and only on a win, once per floor, in the result's batch. Say on the result screen how many
   best moves earned tickets. Calibrate against the design's numbers (`best-move-gap.mjs`) at one setting only.
3. **Phase B's leftover (fix first, its own commit):** `revokePartyMember` during a battle deletes a never-came admit, so `takeTowerEnds`
   never writes their end: a start item used as the floor began isn't given back, and a party copy's fight isn't cleared. Fix at the
   cause, with a test.
4. Everything else as the build brief's "Each phase" says (impact map, `e2e/areas.json` for every new file, key sizes to
   `notes/assets/tower-shop-v2/`, decision note at most 250 words). **The PR body goes in `notes/pr-body.md` ON YOUR BRANCH
   `claude/tower-shop-v2-c`** (at most 40 lines), never on director-notes. Tests that draw from a random counter deal slot items only
   (phase B's lesson). Push at each real step. When done, stop and say so: the director opens the PR, starts the review and merges on green.
