**Money and trades, played as random stories** (job 10, `money`)

Neither is open to players yet: buying coins is off, and only admins trade.

**What changed**
- A refund or a dispute that reaches us before the payment itself now lands on it. Before, it was dropped, and the coins were added later anyway.
- A payment that never gave coins (a card from abroad), disputed before our refund of it went out, no longer takes coins from the buyer or counts as a chargeback.
- When support has sent a whole payment back by hand, a refund of ours still waiting on it is marked void. Before, it alerted support every 15 minutes with nothing left to send.
- An account deleted at the moment its dispute or refund is written no longer leaves its id on the sales record we keep.
- When a bank only asks about a payment (an inquiry), no coins are taken and nothing counts. Support is told once, with the day the bank wants its answer by, and once that it's over. If it becomes a real dispute, it's handled as one then, once.
- When support sends another amount by hand than we owed, the alert says what to do. Too little: how much is still to send, which takes no coins and doesn't count again. Too much: the rest of the coins weren't taken, and Refund in full takes them.
- A payment whose amount isn't our price always goes back whole, also when support has sent part of it by hand.
- A refund made in Stripe's Dashboard that fails and is sent again takes its coins and counts once.
- When the bank disputes a purchase again, or appeals, nothing more is taken and support is told. A dispute Stripe prevented takes and counts nothing, and support is told.
- A trade can't open with an account being deleted, or a friend who unfriends you, at that same moment.

**What a player sees:** Confirm in a trade can be pressed again when both have confirmed and the trade didn't go through. Before, it stayed grey. No words changed.

**For Eric, before coins go on sale:** Stripe's webhook also needs `charge.dispute.updated` and `charge.dispute.funds_withdrawn` ticked. The list in the payments audit has them now.

**Lane:** full (money), with a second reader.

**Tests**
- New `money-stories.test.ts`: three people buy, spend, refund, dispute, get closed, delete and come back, with Stripe's events late, twice, lost or out of order, and payments paused. A small model tells the same story and is compared after every step. Then two or three requests at once, with calls that fail.
- New `trade-stories.test.ts`: the same for trades. No copy is ever twice or gone, and a trade moves exactly the list both people confirmed.
- New plain tests for each fix, in `stripe.test.ts`, `trades.test.ts` and `trade-confirm.test.ts`. Each fails on the old code.
- Checks changed: the hand-refund alert's words in one `stripe.test.ts` check ("settle the difference by hand" is now "Still to send by hand, taking no more coins: 1 cents"). Three checks in `refunds.test.ts` and five calls in `stripe.test.ts` also carry the payment's total (`paid`). None removed.
- Run by the author: the server and app typechecks, the payments and trades unit tests (243 pass), and 2,880 money stories on the final code, all clean.
- Not run: the browser specs (CI runs them all for this change).

**Docs:** `docs/areas/payments.md`, `docs/areas/shop.md`, `docs/decisions/2026-12-24-money-and-trade-stories.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRumbsVqbP2NjJMFj8M
