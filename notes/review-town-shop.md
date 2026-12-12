# Review: PR #1379, the town shop's board keeper (head 0986b72f). Read-only, full lane.

**Verdict: no blockers. Coins, the route and the stored data hold. 2 should-fix items (both player-visible, no money) and 3 notes.**

## Should fix
1. **Eric's Dec 12 board border is missing (sure).** The build brief says: "Every board gets a thin border that is a soft gradient
   between that board's own two colors" (Eric, Dec 12, overriding "no frame"). Nothing in the diff draws one. `boardVars`
   (core/src/boards.ts:77) has no border variable, and the in-game board, `BoardPreview.tsx` and the list's `.bk-swatch` (a solid
   #12131a edge, board-keeper.css:76) don't draw one either. The header of boards.ts:3 still says "no frame". It needs the border or Eric's OK to skip it.
2. **The new Gold and Paragon boards don't get the arrow, highlight and glow colors that main tunes for Classic Gold and Green (sure
   the overrides don't apply; how badly they blend is from the hex values).** styles.css:675-682 and :19528 match only
   `[data-board-colors="gold"|"green"]`. Their comments explain that Ctrl's yellow square, the yellow-orange arrow and the boss glow
   "melt into the gold squares", and that Shift's green blends into green squares. The Gold Board's dark square (#dcab45) is close to
   Classic Gold's (#e8b640), and the Paragon Board's (#62ad80) is green. With either board on, those marks fall back to the `:root`
   defaults main moved away from. Fix: give boardVars (or installBoardSkins, prefs.ts:134) the same overrides for those two boards. Check Radiant's (#e58a6a) orange arrow too.

## Checked and fine
- **Coins (accounts.ts:1984-2023).** The price is the server's own: boardPrice, even with SHOP_FREE on, and nothing the client sends
  is read but `item`. Two buys at once share one op (`shop:<acct>:<item>`) plus a NOT EXISTS guard, so they charge once; a retry is
  a no-op success. A stale or negative balance is refused in the same transaction (applySpend). The ledger row is the shop's usual
  one, so item returns and the ledger audit see it. Guests are refused where sign-in is set up (api.ts:837 covers `/api/shop/*`), and
  `userId` is always the session's. Nit: an item in the "board" slot that isn't in BOARD_SKINS would fall through to the free price
  with no rank gate (:1993-1995). That can't happen today, but a refusal there would make it safe.
- **Route.** `POST /api/shop/board-off` runs after the 401 (api.ts:748), the guest gate and index.ts's one Origin check. It only
  deletes the caller's own `equipped` row with slot "board". Put on goes through `equipItem`'s "Get it first." check, and admin copies
  cover only `king` boards.
- **Stored data.** There's no migration. shopState drops unknown items and slots as before, and main without this PR would ignore
  "board-*" rows if it were reverted. Guest merge, data export, account deletion and `returnItem` (purchases.ts:1240, which takes the
  board off if worn) all handle a "board" row. Boards are returnable within the 2-per-life limit, which matches the Handbook's wording.
- **Normal play.** With no board bought, `accountBoard` stays null and `boardColorsShown()` equals main's `boardColors()`. The skin
  rules only match skin ids. Nothing goes into any protocol: the lobby and duel read only `owned`, for chat packs. Apart from "Classic Gold", the
  Settings hint changed for everyone (Settings.tsx:161), and the PR body lists that change.

## Notes (not blockers)
- **Rank gate.** `peakTier` (ranked-schema.ts:213) matches the profile's peak. The test ladder (PR #1376) writes `peak`
  (test-ladder.ts:284), so an admin can climb against the bot, buy any rank board and keep it after Off resets the rank. That's
  admin-only and temporary. A silent-pool climb behaves the same way: fairplay-pool.ts:145 restores the rank snapshot on release,
  but a board bought during the pool stays. Both are cosmetic and cost coins.
- **"Tap here to type" (item 6) is on main, not from this PR.** It's the town chat's typing-strip hint (Eric, Nov 12; TownChat.tsx:511),
  and TownChat renders in every room (Town.tsx:1449). The PR doesn't touch TownChat, chat.ts or town-chat.css. The shop's light
  "day" wall just makes the hint easier to see.
- **Secrets (item 7).** There are no emails, account ids or secrets in the diff. All 5 commits end only with Claude-Session.
