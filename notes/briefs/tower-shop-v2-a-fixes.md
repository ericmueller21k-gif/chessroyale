# Tower shop v2 phase A: review fixes (PR #1316)

Model Opus, effort **xhigh** (tickets and stored data), alone. Push to the PR's branch `claude/tower-shop-v2-a` (head f3f74b7f, a plain
push, never force). The review: `notes/review-tower-shop-v2-a.md`; the build brief: `notes/briefs/tower-shop-v2-build.md` (both on
`claude/director-notes`). Read the review whole first, then CLAUDE.md, `docs/areas/battle-tower.md`, `docs/rules/writing.md`.

## Fix (the director's calls)
1. **M1 (a guest sells an item already in a host's party floor):** the review's fix. Seats whose items went in go on the host's fight
   (`Fight.with`), and the sale's busy check looks for them. Also put the same check in `startTowerFloor` (the older sibling: a solo
   floor begun while your party floor is under way puts the same items into both). Tests for both.
2. **m1 (the counter re-deals when your deepest climb's floor moves):** keep the weights' floor with the roll: a `tower_shop.floor`
   column written as the roll moves (through TOWER_COLUMNS, like `refreshed`; download includes it). The core test the review names.
3. **m2 (a dead refresh until phase B):** when the pool has no item outside the first draw, the server answers `refresh: "none"` and the
   button shows greyed "No new items" (same box, nothing hidden). Keep "unbuilt items never show" as is: phase B comes next.
4. **m3:** with `Fight.with`, roll each guest's counter in the host's write batch with the same guard.
5. **m4:** a repeated sale answers from the ledger (leg 0's `asset_id`, leg 1's `delta`), as the buy does.
6. **Call 3:** move the solo `shopRoll` into the result's batch, as the party write does.
7. **Nits:** the `TowerShop.tsx:39` comment; the Handbook line becomes "Once a visit you can see three more for free."

Out of scope: m5 (the director shows Eric the sell sheet), call 5 and call 7 stay as recorded.

## Then
- Unit tests for each fix; typecheck; the e2e specs the change touches (phone) under the shared lock. Key-size sheet only for the
  refresh button's new state (to `notes/assets/tower-shop-v2/` on director-notes).
- `node scripts/impact.mjs --diff` before pushing. Update the decision note (still at most 250 words) and `docs/areas/battle-tower.md`.
- Write `notes/pr-fixes.md` on the PR branch (at most 15 lines: each finding → what changed, checks changed old → new), push, and end
  with a short report. Don't open PRs or message anyone.
