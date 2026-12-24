**Money and trades, played as random stories** (job 10, `money`)

Neither is open to players yet: buying coins is off, and only admins trade.

**What changed**
- A refund or a dispute that reaches us before the payment itself now lands on it. Before, it was dropped, and the coins were added later anyway.
- A payment that never gave coins (a card from abroad), disputed before our refund of it went out, no longer takes coins from the buyer or counts as a chargeback.
- When support has sent a whole payment back by hand, a refund of ours still waiting on it is marked void. Before, it alerted support every 15 minutes with nothing left to send.
- An account deleted at the moment its dispute or refund is written no longer leaves its id on the sales record we keep.
- A trade can't open with an account being deleted, or a friend who unfriends you, at that same moment.

**What a player sees:** nothing new. No words changed.

**Lane:** full (money), with a second reader.

**Tests**
- New `money-stories.test.ts`: three people buy, spend, refund, dispute, get closed, delete and come back, with Stripe's events late, twice, lost or out of order, and payments paused. A small model tells the same story and is compared after every step. Then two or three requests at once, with calls that fail.
- New `trade-stories.test.ts`: the same for trades. No copy is ever twice or gone, and a trade moves exactly the list both people confirmed.
- New plain tests for each fix, five in `stripe.test.ts` and `trades.test.ts`. Each fails on the old code.
- Checks changed or removed: none. The fake Stripe in `stripe.test.ts` can now look up a checkout by its payment.
- Run by the author: the server typecheck, the payments and trades unit tests (198 pass), and 3,600 more stories on the final code (2,400 of money, 1,200 of trades), all clean.
- Not run: the browser specs (CI runs them all for this change).

**Docs:** `docs/areas/payments.md`, `docs/areas/shop.md`, `docs/decisions/2026-12-24-money-and-trade-stories.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRumbsVqbP2NjJMFj8M
