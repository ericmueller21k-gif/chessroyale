# Brief H: solo games earn a few coins a day, with an info tip (Eric, Dec 5)

Opus, effort high (coins: wallets), full lane (`full-e2e`, a quick independent review). Eric, Dec 5 (his results screen: "Games on your
device don't earn coins."): *"Put an information thing there and make it simple. Just say offline games earn no coins with a little i ...
When you tap on it, a little pop-up, not a blue pop-up, just a normal one ... because coins can be purchased with real money ... concise
... I like the idea of you could earn it once to twice at a lower amount ... log in, play a boss, get a couple coins. But then after that,
it can just say you've reached your maximum coins that can be earned offline for the day ... with the information thing."*

- Legal: none known. Solo paid 0 because a device's result can be faked (docs/decisions/2026-12-03-solo-pays-little.md), not for any law.
  A small cap keeps a faked result worth little; `SOLO_PAY.coinsPerDay` is the switch (0 turns it off anywhere, any time).
- `SOLO_PAY.coinsPerDay` 0 → 30 (about one boss game's worth at `PLAY_COINS.perMinute` plus its win; a key is 100). Same caps per account
  as today's play coins; tokens stay 0; check every `device`/`party`/`alone` kind takes it the same way, and the levels-wait rule (does a
  game that pays coins now pay waiting levels? keep levels waiting for solo: decide and write it).
- The strip: "Solo games earn up to 30 coins a day." with the coins it paid, and once they're used: "You've earned today's 30 coins from
  solo games." Each with an (i) that opens a plain small pop-up (the app's ordinary sheet or card, not the blue one): why, in one or two
  sentences: coins can be bought with real money, and a game on one device can't be checked, so it pays a little. Words per
  docs/rules/writing.md. ("Solo games", Eric's "offline": these games need no other player, and "offline" would be wrong when online.)
  The party/raid lines the same way.
- Mockup still first: to notes/assets/, the director shows Eric; build on while he looks. Handbook's XP and coins lines; accounts.md.
