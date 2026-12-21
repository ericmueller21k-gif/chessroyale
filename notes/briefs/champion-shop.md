# Brief: buying a champion, with a random chroma (Dec 21)

Fresh helper, after champion-chromas has merged. Opus, effort high. Full lane (`full-e2e`, an independent review, a delta review): coins,
stored data and odds. New branch: `git fetch origin main && git checkout -B claude/champion-shop origin/main`. Read
`notes/briefs/rules-common.md`, docs/areas/shop.md, accounts.md, payments.md, god-king.md, the board keeper's boards (`buyItem`, `SHOP.boards`),
crates' rolls (server `openCrate`) and #1597's `wearCopy`.

Eric, Dec 21: "replacing the god king as a purchasable thing"; "Now add 10 chromas to each champion, you get a random one when you buy the
champion, same rarities as crate color scheme".

The director's calls:
- **Price:** 500 coins each, in `SHOP` settings (a placeholder; Eric can change one number). Always costs its coins. The God King is free and everyone's.
- **What you get:** the champion in his own look, plus one chroma rolled by the server as you buy, by the chroma weights. Bought once per
  account. Both looks are yours, and you choose which one he wears.
- **No reroll:** a champion can't be returned (`Item returns`), as crates can't: a return and a second buy would roll again. The buy says so.
- **The odds show before you buy,** exact, for all ten, on his card's page, as a crate's do. The same rules on who may buy a random item as crates have.
- **One batch:** coins out, the champion and his chroma in, one ledger op; a double tap, two tabs or a retry never charges twice, never
  rolls twice, and a retry shows the same chroma.
- Equipped on the account like the board (guarded insert), so he follows you between devices. Only you see him, as now. Guests: God King only.
- The tester's picker stays for testers and wins on that device.

Do: core (the items, price, odds line), server (buy, roll, state, equip, migration if needed), the shop's Champions section and the
locker's tab (grouped by `line`: classic, silly), a reveal of the chroma you got that reuses the crate reveal card, Handbook and odds text
(docs/rules/writing.md). **Mockup first** (shop card with the odds, the locker, the reveal) at phone and laptop, to `stills/champion-shop`;
report it and carry on. Then every key size, each cell checked. Keep him out of trades, crates and the daily gifts.

Tests: the roll against the weights, one charge under races, no return, the equip race, odds text equal to the weights, e2e buy and equip.
Prove and hand off as rules-common says; PR body to notes/pr-body-champion-shop.md; report to the director. About 2 hours.
