# Solo games earn up to 30 coins a day, with an (i) that says why (Dec 5, 2026)

**Eric, Dec 5**, on his result screen's "Games on your device don't earn coins.": *"Put an information thing there and make it simple.
Just say offline games earn no coins with a little i ... When you tap on it, a little pop-up, not a blue pop-up, just a normal one ...
because coins can be purchased with real money ... concise ... I like the idea of you could earn it once to twice at a lower amount ...
log in, play a boss, get a couple coins. But then after that, it can just say you've reached your maximum coins that can be earned
offline for the day ... with the information thing."* Brief H (`notes/briefs/solo-coins-small.md`, branch `claude/director-notes`).

## What changed

- `SOLO_PAY.coinsPerDay` 0 → 30. A game whose pay rests on one device's word (`device`, `party`, `alone`, `room`, `tower`) pays play
  coins by the solo rule (1.8 of the minutes XP paid, no minimum, no bonus), held to what's left of the XP day's 30. Server: reason
  `play-solo`, guarded in the same statement on the day's `play-solo` sum (`server/play-coins.ts`). Tokens stay 0.
- The strip: the count and "Solo games earn up to 30 coins a day." in the parts' place; once the day's are used, greyed, "You've earned
  today's 30 coins from solo games." Each with an (i) that opens the app's normal card (the sign-up prompt's), one sentence on why.
- The waiting levels' and streak prizes' lines say "your next game that earns full coins"; so do the streak note and the Coin Boost
  Crate's. The Handbook's XP and coins lines; the internal handbook.

## The calls

1. **One allowance for every kind.** All five kinds share the day's 30. Separate allowances would make a farm five times as big, and
   the party and raid kinds are the same farm with a second account. A room's line says what that kind earns ("Boss battles with friends
   earn up to 30 coins a day."); its used-up line says "from games like this", and its (i) card says solo games share the 30.
2. **No bonus, no coin boost, apart from the day's 300.** A win is the device's word too. A boost would turn 30 into 75. Apart from the
   300 so the strip never shows "PLAY TODAY" for these games, and 30 is too small to matter against it.
3. **Their levels still wait** (the brief's question). 30 coins is the most a faked result can be worth in a day; a level's crate and key
   are worth more than that (a key is 100). So a game on one device's word never pays a waiting level, even when it pays coins.
4. **"Full coins"** names the games that pay waiting levels, since "a game that earns coins" is no longer the right test: a solo game
   earns a few now. "Online game" would be wrong for a Boss Battle party.
5. **"Solo games"**, never Eric's "offline": these games are played online too, and need no other player (the brief's call).
6. **The (i)'s tap area is the whole strip**, as the streak panel's is: a button, so it never skips the end screen's run. The card is
   portaled to the page's body (the strip clips what's inside it).
7. **0 still turns it off** (`gameCoins`' fourth argument in the tests): the coins answer `none` with the kind and the Dec 3 lines show,
   with the (i) and a card that says these games don't earn coins.

## Tests (old → new)

- core `play-coins.test.ts`: "a game whose pay rests on one device's word (Dec 3): none, its kind the reason …" → every kind pays from the
  day's 30 (held to it, then none; a fair-play hold's reason now "held" before the kind); new: the strip's view, its lines and the card's
  words. `xp.test.ts`: the waiting lines "earns coins" → "earns full coins".
- server `rewards.test.ts`: probe 1's device games: none → the day's 30 once, `play-solo` the only coin op; "a game the server's replay
  takes" coins 0 → 30; the level-wait tests' coins none → 22 (and the lone raid's 8, the allowance shared); `match-end-save.test.ts`: a
  raid of one, none → 22 `play-solo`; `coin-boost.test.ts` and `play-coins.test.ts`: `coinDayOf` answers `solo` too. New in
  `play-coins.test.ts`: every kind from one allowance, apart from the 300, games landing at once, the next day.
- e2e `xp.spec.ts`: the level-up game's coins 0 → 22, the strip's why → its line, then the (i)'s card (and the strip's box the same after
  it); the strip test's account coins 0 → 22. `xp-rewards.spec.ts`, `quests.spec.ts`: "earns coins" → "earns full coins". None guards a
  rule in `docs/rules/eric.md`.

## The review's fixes (Dec 5, notes/review-solo-coins-small.md)

- The game that uses up the 30 shows its coins with "You've earned today's 30 coins from solo games." in the parts' place (the
  director's call on N4, from Eric's "after that, it can just say you've reached your maximum"). Same box; nothing moves.
- A room's "used up" line is "You've earned today's 30 coins, shared with solo games." The brief's "…from solo games and games like
  this." is 67 letters and would take three lines of the strip on the narrowest phone (the core test caps these lines at 56, two
  lines); this one says the same in 55.
- A game that paid nothing with the day not full says "This game was too short to earn coins." with no (i), since the allowance isn't why.
- A line that says such games don't earn coins (the allowance off, or a row saved Dec 3 to 5) opens its card in the same form.
