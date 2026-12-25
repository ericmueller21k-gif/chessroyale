Trades before the opening: the waits, the reasons and where coin packs are sold

`TRADES.enabled` and `PAYMENTS.live` stay off. Full lane.

**What players see**
- A new account can trade 7 days after it's made (`TRADES.newAccountDays`), by email or by Google. The waits on an account run at once, and the one that ends last counts.
- An account whose coins are below zero can't trade. It sees "Trading isn't available on this account." Its friend sees "Not ready".
- What an account gets, or uses a forge on, from its starting coins on stays with that account. Other items it had before trade as usual.
- Tapping a greyed item says why it waits or why it can't be traded, in the page's floating note. A screen reader hears it with the item.
- The line under the sides says when the friend needs an email address, and "Waiting for Maya to be ready." once you have pressed Ready. It updates by itself when the friend adds an email. Nothing in the trade window moves or grows.
- Coin packs aren't sold in Saskatchewan and Manitoba: the same greyed Buy, with its own line. The terms name both provinces.
- The Handbook's Trades has the new-account wait, the tap for the reason and the Claus Crate's items.

**How**
- Coins below zero are checked at the offer, at Ready, at each confirmation and in the move's own batch, for both wallets.
- The starting coins' time is read from the grant's ledger row: no new column, no migration.
- The province is Cloudflare's region code beside the country (`PAYMENTS.buyers.notIn`). A region that isn't known is sold to. The region is a required parameter of every buying call, and each route has a test that fails without it.
- New scene `trade-why` for the sizes page.

**Changed checks (old → new)**
- `handbook.test.ts`, the terms' Buying coins: "in the United States or Canada." → "in the United States or Canada, except in Saskatchewan or Manitoba."
- `shop-words.test.ts`: the hold lines equal on the app and the server, now `newAccount` too.
- `trades.test.ts`, `payments.test.ts`, `stripe.test.ts`, `money-stories.test.ts`, `who-buys.test.ts`, `coin-screen.test.ts`: fixtures gained the new facts (`createdAt`, `coins`, `region`). Their checks are the same.
- The nine server test files that call `buyStatus`, `answerBand` or `recordCheckout` import them from `test/buying.ts`, which says the region isn't known unless a test gives one.
- None removed, and no guard test of `docs/rules/eric.md` changed.

**Tests:** typecheck; all server units on the first round (3,797), and the 14 files of trades, buying and refunds again (332); 240 core and app units; `trades.spec.ts`, `languages-coins.spec.ts` and `handbook.spec.ts`. New: `trades.spec.ts` compares the trade page's places with and without the new lines at every key size.

Stills: branch `stills/trades-before-opening` (phone, computer, every key size).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu1mt7YMyZx6xWULWo
