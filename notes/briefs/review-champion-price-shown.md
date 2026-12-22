# Delta review: a buy never charges a price the page didn't show (Dec 22)

Read-only, fresh eyes, about 30 minutes. Branch `claude/champion-price-shown` at 67195095aab1b8e7773e24b2e946638f67025ef4 against `origin/claude/champions-on-sale` (0d66648f6, reviewed) with main merged in: the work is in packages/core/src/shop.ts, packages/server/src (accounts, api, champions), packages/app/src (account.ts, champion-shop, champion-tab, screens/Shop.tsx) and their tests. PR body: `notes/pr-body-champion-price-shown.md`. It takes players' coins, which they can buy with money.

1. **Server:** the price the app sends can only refuse a buy, never set what's charged. A retry of a buy that went through is answered as that buy, whatever price it carries. Odd values (a string, null, NaN, 1e9, a negative) are refused or treated as no price, with nothing charged.
2. **App:** `told` and `priceNow`: after a refusal the row, the card, the greyed Buy and the next request all use the new price; a price that moves twice; one that moves back; an account switched on the same page; a page open across a deploy, old app with new server and new app with old server.
3. **A new request id after a refusal** and the same one after a lost answer: never two charges.
4. **The last champion:** `boughtBy` looked for once more before "you have them all": right for the same tap's overlap, and never someone else's or an older buy.
5. **The discount's struck-through price** shows only for our own discount.
6. **Words:** "The price is 800 coins now. You weren't charged." is true every time it shows, also when short of coins.
7. **Tests:** each new check fails with its fix taken out (break it locally and look; push nothing).

`e2e/profile.spec.ts:915` failing there is known: its fix belongs to #1673.
Give each finding as: where, what a player would see, how sure you are, blocking or not. Report by message to the director; a weakness that works today goes there only, never in a public file. Write no code, open no PR, comment nowhere.
