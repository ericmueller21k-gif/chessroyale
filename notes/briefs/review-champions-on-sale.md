# Review: champions go on sale (Dec 22)

Read-only, fresh eyes, about 30 to 40 minutes. Branch `claude/champions-on-sale` at 0d66648f69817ac9303d7c644bf0024249509853 against `origin/main`. PR body: `notes/pr-body-champions-on-sale.md`. The diff is small: it turns on a buy that
was built and reviewed in #1605 (`docs/decisions/2026-12-21-champion-shop.md`) and has been off since. So review the whole buy as it will run with the roll filled, not only the diff. It takes players' coins, which they can buy with money.

1. **Coins:** one tap, two taps, two tabs, a lost connection, a retry, a reload in the opening: one charge and one champion, or neither. Coins never below zero. The server's own price, never the app's; what a player sees if the price changes
   while the window is open.
2. **Odds:** what "Show odds", the Handbook and the buy say is what the server rolls, also when some champions or colors are already yours, and when one is left. The colors' odds are `CHROMAS`. Nothing the app sends changes the roll outside a test server.
3. **Who can't buy:** guests, Belgium, the Shop resting, a banned or restricted account, whatever crates refuse. Compare with a crate bought for coins: any refusal there that's missing here is a finding.
4. **Refunds and deleting:** a coin pack refunded after its coins bought a champion; an account deleted or merged; the data export.
5. **The free capsule and the buy share one list now:** the capsule's champion and the buy never collide, and what a player owns counts in both.
6. **Words:** the window, the odds, the Handbook, the terms: true, plain, American, the same everywhere.
7. **Turning it off again:** an empty roll and `PAUSE_SHOP`, with a window left open and with an opening running.
8. **The tests:** the changed checks still prove what the old ones did, and at least one fails if a charge is doubled or a roll is taken from the app (break it locally and look; push nothing).

Give each finding as: where, what a player would see, how sure you are, blocking or not. Report by message to the director; a weakness that works today goes there only, never in a public file. Write no code, open no PR, comment nowhere.
