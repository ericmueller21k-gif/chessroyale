# #1283 delta-review fixes (tower shop step 2: the piece items)

PR #1283, branch `claude/tower-shop-pieces`, head afb3bd04 (the seal's shop page now takes its full width; its CI run may still be
going: don't wait for it). The delta review of 62027af2..a6f1f76b (Dec 6) found no blockers, one major, five minor and three nits.
Fix them on the same branch and push. Lane: full. Effort xhigh: items, the server, stored data and fair play.

First `git merge origin/main` if main moved. Run `node scripts/impact.mjs <the files below>` before you start and
`node scripts/impact.mjs --diff` before pushing; at the end report what it gave you, what it missed, and the time it saved or cost.

## Fix
1. **Major: on the board, a party's second item shows before it lands.** `packages/app/src/components/TowerItem.tsx:79`.
   `itemShownBoard` takes the turn's first item moment (`moments.find((x) => x.kind === "item")`). With two items landing at one turn's
   start (Ann's Extra Pawn, Bo's Comeback Knight), during the Knight's show the Pawn's moment is over, so it returns null and the board
   draws the Knight through the whole banner; the drop then falls onto a square already showing it. Pick the item moment still playing
   (`now < x.at + x.ms`), the twin of the chip's earlier fix. Add a unit check with two item events. Watch it frame by frame
   (`npm run frames:boss` or the tower's equivalent) if you can stage two items; say if you can't.
2. **Minor: the first holder's chip goes back to grey while the second item is weighed.** `packages/app/src/components/TowerItemChip.tsx:16`.
   While the room broadcasts the Knight's step as `thinking: true`, Ann's landed Pawn (`landed.at === crowdMoves`) gets `landsAt` =
   Infinity and her chip shows "Wait: a pawn lost" again. Return Infinity only for the item whose moment is still to come (or latch lit).
3. **Minor: a failed give-back loses the item.** `packages/server/src/tower.ts:718` and `:730`. The give-back runs after the run's
   `UPDATE`, in its own `applyOp` batch; any D1 error between them loses it and the device's retry sees "between". Put the give-back's
   op statements in the same `sql.batch` as the `UPDATE` (as `takeWithTickets` does), guarded so both apply or neither.
4. **Minor: the host's late answer for a dropped item lands the next item on the no-engine fallback.** `packages/server/src/lobby.ts:1754-1757`,
   `packages/chess/src/tower-items.ts:304`. When `dropGoneItems` drops the item a step is waiting on, ask again with a fresh
   `stepRequest` and `bossKey` so the late answer is ignored. Fix the chess test whose comment accepts the fallback.
5. **Minor (docs): the item record is the device's word.** `docs/decisions/2026-12-05-tower-piece-items.md:57`, `docs/areas/fairplay.md:252`,
   the comment at `tower.ts:662`. Say "the device's report of the landing, paid for with the item". Write down that helped wins must keep
   counting in the wins tail because the mark is the device's to make. Optionally the reason line says how many helped floors it left out.
6. **Minor: the give-back can push a player over `TOWER_SHOP.carry`** (`tower-shop.ts:193`, `:294`: used item, buy another from a second
   tab, leave free, given back, now 2). Call: refuse a buy while a floor whose item was used is under way, if that's a few lines;
   otherwise record it as an accepted edge in the decision note. Say which.

## Nits
- `.ti-words` is a flex container, so its `text-overflow: ellipsis` does nothing. Give `.ti-wait` `overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; min-width: 0` so any future overflow shows "…".
- "Wait: move 10" shows while you play move 10, though the item lands as move 11 begins. Make the number the move it lands on, if the
  words still fit 360 px (the e2e fit check), and update the tests and docs that name it.
- A party floor that ends free for everyone, or whose room dies (`settleStale`), keeps a landed item used. Record it as accepted in the
  decision note (the piece was played; a refund there would need its own path).
- "Wait: 2 pawns down" shows while already 2 down but in check or with no free square: leave it, it's true in spirit.

## Testing
Full lane, but the helper testing budget: typecheck, the unit tests of the packages you touched, and the battle-tower spec if you change
what it checks. CI runs the full suite (the PR carries `full-e2e`). Don't wait on CI.

## Finish
Commit (messages end with only the `Claude-Session:` line of your session, no Co-Authored-By), push to `claude/tower-shop-pieces`, and
write `$PRBODY_ADDITIONS` as a short section for the PR body to `notes/1283-delta-fixes-done.md` on branch `claude/director-notes`
(what changed, player-visible changes, checks changed old → new). Report: each finding fixed or how it was decided, the impact-map notes.
