# #1283 review fixes (tower shop step 2: the piece items)

PR #1283, branch `claude/tower-shop-pieces`, head 62027af2. The full-e2e run was clean (1372/0/0). The xhigh review (Dec 6) found the
items below. Fix all of them on the same branch and push. Lane: full. Effort xhigh: items, the server and fair play.

Before you start, run `node scripts/impact.mjs <the files below>`. It's on main, not on this branch yet: merge `origin/main` into the
branch first. Main may still be red until #1286 merges; merge main again after it does. Before pushing, run
`node scripts/impact.mjs --diff`. At the end, report what it gave you, what it missed, and the time it saved or cost.

## Fix
1. **Blocker: a party member's item lands and is used after they left, were kicked, or never arrived.**
   - Where: `packages/server/src/tower.ts:1043` reads every member's item at START. `packages/chess/src/tower-items.ts:225-230`
     (`dueItem`) never asks whether the holder is still in the room. `packages/server/src/lobby.ts:1754` (`takeItemUses`) uses it.
   - Fix: when a holder leaves, is kicked, or hasn't arrived as the battle starts, their unlanded item is dropped. For example, a runner
     method marks `MatchState.towerItems[i]` gone; `dueItem` skips it, and the item is never used, so it stays held.
   - Test it through `LobbyCore` in the server tests: a leaver's, a kicked member's and a no-show's items never land and stay held.
2. **The Bishop rule (the director's call): `bishopBehind` 1 → 2.**
   - Both the Bishop and the Knight then leave you at most 1 pawn up in material.
   - The Bishop's edge is landing from move 10; the Knight's is its squares (your half of the board). Prices stay for now: the tower
     shop v2 design re-prices every item.
   - Update the decision note (`docs/decisions/2026-12-05-tower-piece-items.md`, call 4), the card line, the tests and the area page.
3. **The waiting words name both conditions, one at a time.** `pieceItemWait(id, crowdMoves)`:
   - Bishop: "Waiting: move 10" until move 10, then "Waiting: 2 pawns down".
   - Knight: "Waiting: move 12" until move 12, then "Waiting: 2 pawns down".
   - Extra Pawn stays "Waiting: a pawn lost".
   - One word for the idea: "down" everywhere (the card lines say "2 or more pawns down").
   - Check the widest words fit at 360 px with the e2e's fit check. "Reinforcement Bishop · Waiting: 2 pawns down" measured 216 px of
     about 228 in Archivo 700 10px. Shorten them if they don't fit.
   - Update the e2e's expected words, and regenerate the waiting key-size sheet at every key size (Eric's rule) into
     `notes/assets/tower-shop-2/`.
4. **The chip lights for its own item.** `packages/app/src/components/TowerItemChip.tsx:17`: match the holder's own moment,
   `x.kind === "item" && x.square === landed.square`, not the turn's first.
5. **A free leave never uses a landed item.** `packages/server/src/tower.ts:708` uses it whatever `free` (line 705) says.
   - Use it only on a counted leave. A free leave is as if the floor never began, and the item lands again on the replay.
   - Update the e2e's last step ("Left before your 2nd move: free; ...").
6. **Fair play sees the help.** Carry the landed item into the floor's `BossRecord` (`tower.ts:643` `floorBattle`, read by
   `fairplay-bosses.ts`) so the review page shows it.
   - Leave item-helped solo floors out of the guard's "strongest boss beaten" and "highest floor won".
   - Add a server test.
   - Update `docs/areas/fairplay.md` in a line.
7. **Docs and comments:**
   - `docs/areas/battle-tower.md:228` and `:233`.
   - The decision note's line 39.
   - "a party's items each land on a turn of their own" is wrong: a second item can land at the same turn's start. Say so, and fix
     the comment and test title at `packages/chess/test/tower-items.test.ts:203`.
   - `e2e/battle-tower.spec.ts:1176`'s list.
   - The Knight's card line.

Not to change: `banners.test.ts` (a guard of `eric.md:278`/`:281`). The PR adds the item's view to it; the director is asking Eric.

## Process
- Locally, run only the tests you write or change: the touched unit tests, the battle-tower e2e's "piece items" and "seal's shop" tests,
  and the tower-party ones you touch.
- Run the typecheck.
- Push to `claude/tower-shop-pieces`. Don't open PRs or wait on CI: the director watches it.
- Commit messages end only with: `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`
- Report: what changed per item, tests run, the new waiting sheet's path, the "checks changed (old → new)" lines for the PR body, and
  the impact map notes.
