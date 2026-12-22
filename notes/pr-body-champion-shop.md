# Champion shop: one random champion in a random color, for coins

Eric's Champions tab: one button buys a random champion in a random color. **Nothing is on sale yet:** `SHOP.champions.roll` (core settings)
lists the champions that can be rolled, and it's empty until the director says which are ready.

**Server**
- `POST /api/shop/champion` takes 500 coins (a placeholder) and gives the copy in one ledger op. Every champion has the same chance, colors follow the
  `CHROMAS` weights, and a pair you have is never rolled. A retry answers the first result; two buys at once never land the same pair. Closed in
  Belgium and while the shop rests, as crates are.
- `POST /api/shop/champion-on` wears one you own, with its primary or secondary colors, on the account.
- New tables `champions` (`no_trade` for the free capsule's) and `champion_on`; both are in the account's download and its deletion.

**App**
- The locker has a Champions tab: your champions, their colors and "Swap colors". A tester's pick still wins on that device.
- Handbook, privacy and terms name the random champion, its odds and that it can't be returned, only once one is on sale.
- `account.ts` `takeShop`: a shop save's late answer changes only what it saved (a buy made meanwhile was undone on screen; the board, God King effect and
  quick chat saves had it too), and a failed pick no longer drops a newer one (champions and boards).

**Still to come on this branch, once #1606 lands:** "Use" in the preview, the buy button and the reveal.

**Player-visible changes**
- The locker's Champions tab (God King only until champions are sold). Its tabs are three rows of three on a phone (were 4 + 3).
- 360 × 640: the locker's window is 164 px tall (was 252), so the champions show. A tablet across: the locker no longer runs under the friends panel.
- Testers: Settings' "His own" color is now "Original".

**Checks changed (old → new).** None guards a rule in `eric.md`.
- `e2e/shop.spec.ts`, the locker's tabs: 7 → 8 with Champions; phone rows 4 + 3 → 3 + 3 + 2; computer row 7 → 8.
- `server/test/account-data.test.ts`: the pinned columns gain the two tables; the test account buys and wears a champion.
- `core/test/payments.test.ts`: the returns line is checked with and without champions on sale. `handbook.test.ts`: "Crate keys can't be returned" also takes
  "Crate keys and random champions".
- `server/test/ledger.test.ts`: `champions` joins the balance tables only `ledger.ts` writes; champion buys join the random ops.

**Run locally:** typecheck; the champions, champion-shop, champion-worn, shop-answers, board-pick, account, ledger, crates, payments, handbook and ci-select tests; `champion-shop.spec.ts`
(phone, desktop, every key size) and the shop, profile and board specs' locker tests. Sheets: `stills/champion-shop` at 827f9df1.

Full lane: `full-e2e`, an independent review and a delta review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsXhA14seUVbetQzp8
