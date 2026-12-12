# Review: PR #1379, the town shop's board keeper (coins, buying, the account's board). Read-only.

Effort xhigh (coins and wallets, the server, stored data: full lane). Opus. About 45-60 minutes; no fuzz marathons.

The PR: branch `claude/town-shop` (head 0986b72f), body `notes/pr-body-town-shop.md` on claude/director-notes, brief
`notes/briefs/town-shop-build.md`, decision `docs/decisions/2026-12-12-town-shop-boards.md`. Review `git diff origin/main...origin/claude/town-shop`.

Look for real problems, each with file:line, the scenario, and how sure you are:
1. **Coins** (`packages/server/src/accounts.ts` buyItem, the board path; `api.ts`): can a board be had without paying its full price
   (SHOP_FREE, a client-sent price, a race of two buys, a retry, a negative or stale balance)? Does buying twice charge once and never
   twice? Is the ledger row right? Can a guest or signed-out caller buy, or buy for another account?
2. **The rank gate** (`ranked-schema.ts` peakTier, core `boards.ts` canBuyBoard): can a player below the rank buy a rank board (test-ladder
   rank from PR #1376 counts?  that ladder is admin-only and temporary, so say if it leaks but it isn't a blocker)?
3. **Put on / take off** (`POST /api/shop/board-off`, `prefs.ts setAccountBoard`): can you put on a board you don't own, or change
   another account's? Is the new route POST with the usual same-origin and sign-in checks?
4. **Normal play unchanged:** a player with no board bought sees exactly main's board colors and Settings (apart from "Classic Gold").
   Other players never see your board (the hint says "Only you see your choice").
5. **Stored data:** no migration; check the "board" slot can't break existing inventory/equipped reads (old rows, unknown slot values,
   the purchases refund path in `purchases.ts` that walks coin buys).
6. One screen check: in the shop room's stills (branch stills/town-shop), a faint "Tap here to type" / "Click here to ty…" shows over
   the room's top-left wall. Say whether it's from this PR or already on main (compare a still of another town room, or read the code).
7. No email or account id in the repo; no secret printed.

Don't edit, commit or push code. Write findings to `notes/review-town-shop.md` on claude/director-notes (at most 40 lines; "no
findings" is a fine result), then report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. Read
notes/briefs/rules-common.md first. Commit messages end only with your Claude-Session line. American English.
