# Payments: support is told whenever a refund by hand leaves the buyer short

Goes in after #1814 and before coins go on sale. **Full lane** (money). Patch: `notes/briefs/tight-money-2.patch`, on 270d10162.

**What changed**
- After a refund made by hand, the server compares what's back at Stripe with what the purchase says went back (all of the payment, when it never gave coins). If the buyer is short, support is told how much is still to send. Before, it added up our refund rows, which missed money that went back and then failed.
- That covers three cases where nobody was told:
  - A payment that never gave coins: a refund fails at Stripe, and support then sends too little.
  - Support had sent the whole payment back before our refund went out. Support's refund fails, and the next one sent is too little.
  - Support sends a failed refund again, and our 15-minute retry takes it for another refund of ours.
- A refund of ours that still goes by itself, or went a moment ago, isn't counted as missing. Neither is the cent that rounding the tax can take.
- The "refund failed" alert says how much to send. It says to send nothing when ours still goes by itself or the buyer has everything back, so nobody is paid twice.
- When support's refund of a whole payment has failed by the time we hear of it, our own refund still goes out. Before, it was dropped, for a payment that never gave coins.
- When a payment that isn't our price was cut off before its refund was recorded, and support sent part of it back by hand, the rest now goes back too. Before, it was marked refunded and we kept the rest.

**Alerts for support (nothing a player sees)**

| Before | After |
| --- | --- |
| refund … failed, …: refund it by hand in Stripe's Dashboard, which settles ours | refund … failed, …: send its 1079 cents by hand in Stripe's Dashboard |
| (the same) | refund … failed. Send nothing by hand: a refund of ours still goes by itself |
| (the same) | refund … failed. Send nothing by hand: the buyer has back all we owe |
| (the same) | refund … failed, so its money didn't go back, and our records don't count it. Send its 1079 cents by hand in Stripe's Dashboard, unless that's been done since |
| (the same) | refund … failed, and the bank disputes its payment and has the money. Send nothing by hand before looking at the dispute in Stripe |
| … too little. Still to send by hand, taking no more coins: 300 cents | the same, ending "300 cents in all" |
| refund … made by hand for one of ours sent too little / too much … | refund … made by hand sent too little / too much … |

**Tests**
- Eight new tests in `stripe.test.ts`. In the money stories, support now sometimes sends too little after a refund fails, and each time support is told to send money, the story checks that it's really missing. CI also plays seed 920016, which found the payment that was cut off.
- Checks changed: three in `stripe.test.ts` lose "for one of ours" from the alert's words, those that name what's still to send end in "in all", and the made-up events of two more now carry the payment's amount, as Stripe's do. None removed.
- Run by the author: 251 unit tests and 1,680 money stories on the final code, all clean.
- Not run: the browser specs, and nothing was tried against Stripe itself.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRumbsVqbP2NjJMFj8M
