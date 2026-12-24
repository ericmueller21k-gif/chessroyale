# Payments: support is told whenever a refund by hand leaves the buyer short

Goes in after #1814 and before coins go on sale. **Full lane** (money). Patch: `notes/briefs/tight-money-2.patch`, on 270d10162.

**What changed**
- After a refund made by hand, the server compares what's back at Stripe with what the purchase says went back (all of the payment, when it never gave coins). If the buyer is short, support is told how much is still to send. Before, it added up our refund rows, which missed money that went back and then failed.
- That covers three cases where nobody was told:
  - A payment that never gave coins: a refund fails at Stripe, and support then sends too little.
  - Support had sent the whole payment back before our refund went out. Support's refund fails, and the next one sent is too little.
  - Support sends a failed refund again, and our 15-minute retry takes it for another refund of ours.
- When support's refund of a whole payment has failed by the time we hear of it, our own refund still goes out. Before, it was dropped, for a payment that never gave coins.

**Alerts for support (nothing a player sees)**

| Before | After |
| --- | --- |
| refund … failed, …: refund it by hand in Stripe's Dashboard, which settles ours | refund … failed, …: send its 1079 cents by hand in Stripe's Dashboard |
| refund … made by hand for one of ours sent too little / too much … | refund … made by hand sent too little / too much … |

**Tests**
- Three new tests in `stripe.test.ts`. In the money stories, support now sometimes sends too little after a refund fails. Both files fail on 270d10162 and pass now.
- Checks changed: the three in `stripe.test.ts` that hold the hand-refund alert's words drop "for one of ours". The made-up events of two more now carry the payment's amount, as Stripe's do. None removed.
- Run by the author: 246 unit tests and 1,680 money stories on the final code, all clean.
- Not run: the browser specs, and nothing was tried against Stripe itself.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRumbsVqbP2NjJMFj8M
