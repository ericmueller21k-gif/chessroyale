# Champion shop: one random champion in a random color, for coins

Eric's Champions tab: one button buys a random champion in a random color. **Nothing is on sale yet:** `SHOP.champions.roll` (core settings)
lists the champions that can be rolled, and it's empty until the director says which are ready.

**Server**
- `POST /api/shop/champion` takes 500 coins (a placeholder) and gives the copy in one ledger op. Champions are equally likely, colors follow the `CHROMAS`
  weights, and a pair you have is never rolled. A retry answers the first result. Closed in Belgium and while the shop rests, as crates are.
- `POST /api/shop/champion-on` wears one you own, with its primary or secondary colors, on the account.
- New tables `champions` (`no_trade` for the free capsule's) and `champion_on`, both in the account's download and its deletion. No champion trades for now.

**App**
- The locker has a Champions tab: your champions, their colors and "Swap colors". A tester's pick still wins on that device.
- Handbook, privacy and terms name the random champion, its odds and that it can't be returned, only once one is on sale.
- `account.ts` `takeShop`: a late shop answer changes only what its request did (a buy made meanwhile was undone on screen; the board, God King effect and
  quick chat saves had it too). A failed pick no longer drops a newer one (champions and boards).

**Still to come here, after #1606 and #1615:** "Use" in the preview, the buy button and the opening.

**Player-visible changes**
- The locker's Champions tab (God King only until champions are sold). Its tabs are three rows of three on a phone (were 4 + 3).
- 360 × 640: the locker's window is 164 px tall (was 252), so the champions show. A tablet across: the locker no longer runs under the friends panel.
- Testers: Settings' "His own" color is now "Original".

**Checks changed (old → new).** None guards a rule in `eric.md`.
- `shop.spec.ts`, the locker's tabs: 7 → 8 with Champions; phone rows 4 + 3 → 3 + 3 + 2; computer row 7 → 8.
- `account-data.test.ts`: the pinned columns gain the two tables. `ledger.test.ts`: `champions` joins the tables only `ledger.ts` writes.
- `payments.test.ts`, `handbook.test.ts`: the returns lines are checked with and without champions on sale.

**Run locally:** typecheck, the related unit tests, `champion-shop.spec.ts` (every key size). Sheets: `stills/champion-shop` at 0b14f752. Full lane: `full-e2e`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsXhA14seUVbetQzp8
