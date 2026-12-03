# Solo pays little: games on one device's word pay no coins or tokens, and their levels wait (Dec 3, 2026)

**Eric, Dec 3**, on the money review's "a made-up legal game pays like a real one": *"Option 2 no question ... the pure challenge a boss
from the main menu or inside their house in the town can get this new change."* Option 2 was "solo paying no coins, crates, keys or
tokens past a small cap" ([2026-12-03-solo-check-tied.md](2026-12-03-solo-check-tied.md)). This is PR 1 of the design
`notes/design-solo-pay-server-bosses.md` (branch `claude/director-notes`), section 3, with the director's calls on its section 14.

## What changed

- **`SOLO_PAY`** in settings.ts: `{ coinsPerDay: 0, tokensPerDay: 0, levelsWait: true }`.
- **Which games** (`XpGame.soloPay`, core's `SoloPay`):
  - `device`: every result `POST /api/results` takes: Solo against bots, a Solo raid, Boss alone, a boss challenged in his home, and a
    Battle Tower floor played alone.
  - `party`: a Boss Battle party's room (only friends; no checker is ever drawn from a party).
  - `alone`: a boss raid whose seats, everyone who sat in it counted (those who left after move 1 too), were all one account's (or one
    guest device's).
- **What they pay:** XP as before (its solo caps), the daily reward, quests and the Welcome Crate's count. No play coins: the grant's
  coins answer `none` with the kind, so the coin boost spends no minutes. No boss token: the solo finish still counts (the town chat's
  line) and answers `token: null`; the room skips `countBossBattle`. The levels they reach aren't paid (`payLevels` isn't called): they
  stay owed, and each game that earns coins pays the levels it reached and 2 of them (call 7).
- **What players see:** the coin strip's "Games on your device don't earn coins.", "Boss battles with friends don't earn coins." and
  "Boss raids on your own don't earn coins."; the reward card, for a level such a game reached, titled "Level 8!" with "The crate and
  key from leveling up come with your next game that earns coins." ("Already in your inventory." only when something is); the
  Handbook's XP section and its line on boss tokens.

## The calls

1. **A Battle Tower floor played alone is a device game until its floors move into a room** (the design's PR 4). Its result comes
   through `POST /api/results` with `tower: true`, which is the device's word like the rest: exempting it would leave the farm open by
   one field. So solo floors pay no coins and their levels wait for now, and the Handbook says so.
2. **Boss Battle parties and one-person raids go under `SOLO_PAY` too** (the director's call 1), keyed to the room's kind
   (`soloPayRoom`), never to `unvouched` in general: an honest room that lost its checker to a blip keeps XP's "solo" cap and the solo
   coin rule. "One person" counts accounts among everyone who took a seat, so one account on two devices is still one person (two
   seats of one account can't check each other's boss moves). A seat that left before move 1 doesn't count (the review's S1: a second
   account resigning at the start); one that left after does, since it looks the same as an honest checker who dropped. A Battle Tower party floor and the Hidden Boss's room aren't these: our
   server will play their bosses (PR 3). The brief said "one line in `lobbyXpGame`"; that line covers coins and levels, and the token
   needs its own line in `writeResult`, since `SOLO_PAY` says tokens 0 and a party's token is the same farm.
3. **Levels wait** (the director's call 2). A game tells only the paying levels it reached itself (`XpRewards.wait`, read as they stand,
   so a replay after they were paid tells none); a level owed from before isn't repeated on every device game's card.
4. **"Your next game that earns coins"**, not the design's "your next online game or Battle Tower floor": a Boss Battle party is online
   and doesn't pay them, and a solo tower floor doesn't yet. Every game that earns coins pays owed levels, so the promise is always kept
   (a game that pays levels but no coins, at the day's 300 say, only pays them sooner). When more wait than the next game pays, the card
   says "within your next N games" (the review's N1).
5. **Only 0 is built for the two numbers.** `SOLO_PAY.coinsPerDay satisfies 0` (core play-coins.ts) and `tokensPerDay satisfies 0`
   (server boss-tokens.ts) fail the typecheck on any other number, so an allowance can't be switched on without the per-day guard it
   needs.
6. **The strip's lines are at most 44 characters** (its existing check), so "Boss battles with friends" and "Boss raids on your own".
7. **A game pays 2 waiting levels beside its own** (`SOLO_PAY.waitingPerGame`; the review's S2: uncapped, 12 device days then one room
   game paid 20 crates, 20 keys and 2 boss crate picks). 2 is about what a device day reaches at the solo caps (1.65), so an honest player
   with one online game a day never falls behind, while a script needs a room game per 1.2 device days. Its own levels first, so "Level
   20!" pays level 20. It caps every level owed from before, so a test switch's jump pays 2 a game too.

## What's left, and a limit

A script on a device still gets XP under the solo caps, the daily crate and its quests. Its levels wait, and room games pay them 2 a
game (call 7); the XP caps bound how many a device day reaches (about 1.65 paying levels). A Battle Tower party floor or the Hidden
Boss's room whose others never come keeps today's rule until PR 3 plays their bosses on our server (the review's N2). Eric is asked separately whether Boss Battle parties should be played on our server (they'd pay fully then).

## Tests (old → new)

- `server/test/rewards.test.ts`: "a game the server's replay takes pays as ever" checked coins > 0 → coins 0. New: probe 1 (a script
  posting the tests' own game all day: no coins, token, level crate or key, no boost minutes spent; the levels told as waiting once
  each; a room game then pays them once), and the levels-wait tests (paid at the next room game once; a party's and a lone raid's
  game; a 20th level's boss crate).
- `server/test/boss-tokens.test.ts`: a counted solo battle's token, the window's first, not null → null, none in the inventory.
- `server/test/ledger-do.test.ts`: the online drop key's test raid had Ann alone → Bo joins and resigns at the start (a raid of one
  drops nothing now); its drop counts are Ann's.
- New: `server/test/xp.test.ts` (`soloPayRoom`'s kinds), `server/test/match-end-save.test.ts` (a raid of one played to its end: XP,
  no coins, no drop, its level waiting; a raid of two as ever), core `play-coins.test.ts` and `xp.test.ts`.
- `e2e/xp.spec.ts`: the level-up game's coins 22 → 0, its strip's line; the coin strip test's grant shown as 22 coins
  (`showSoloCoins`), the account's coins 22 → 0. `e2e/perf.spec.ts` (`@perf`): the same stand-in for the strip's frames.
  `e2e/xp-rewards.spec.ts`: the level-up card's crate and key, then opening a crate with that key → the card's waiting line, the daily's
  crate locked with no key; the 20th level's ten crates and keys and its pick → the waiting line, the pick given in the local database
  for the Crates tab's choice. `e2e/shop.spec.ts`: a solo battle's token box and its token in the inventory → the server's answer has no
  token, the box checked with one put in, none in the inventory.
- The review's fixes: `ledger-do.test.ts`'s Bo resigns at the start → once move 1 is being picked (at the start he's `early`, so the
  raid is one person's); `xp.test.ts`'s "one left early counts too" → it doesn't, one left after move 1 does. Tests that jumped XP with
  the test switch and expected one game to pay every level below now start a level lower or play the rest (`rewards.test.ts` ×6,
  `coin-boost.test.ts`'s Crate Bonus over two games, `xp.test.ts`'s counted game: levels 2 to 14 → 2 and 4). New: the S2 measure and N1
  probe as tests, core's "within your next N games", the Handbook's XP lines; `e2e/xp-rewards.spec.ts`'s 20th level line → "within
  your next 5 games".
