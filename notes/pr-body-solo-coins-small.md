# Solo games earn up to 30 coins a day, with an (i) that says why

Brief H (Eric, Dec 5). **Full lane**: add the `full-e2e` label; a quick independent review (coins and wallets).

## What changed

- `SOLO_PAY.coinsPerDay` 0 → 30. Every game whose pay rests on one device's word (`device`, `party`, `alone`, `room`, `tower`) pays
  play coins by the solo rule (1.8 of the minutes XP paid, no minimum, no bonus), held to what's left of the XP day's 30. All five kinds
  share one allowance. The coins are never boosted and are separate from the day's 300. Boss tokens stay 0.
- Server: reason `play-solo`, op `coins:<game>:<ledger id>`, guarded in the same statement on the XP day's `play-solo` sum (and the XP
  time op where XP's solo cap timed the game). `coinDayOf` answers `solo`; `settleCoins` answers `soloPay`; `grantXp` never boosts them.
- Levels still wait for solo games, even when the game pays coins: 30 coins a day is the most a faked result is worth, and a level's
  crate and key are worth more.
- Player-facing changes:
  - The strip shows the count with "Solo games earn up to 30 coins a day." in the parts' place. The game that uses up the day's 30 shows
    its count with "You've earned today's 30 coins from solo games." in the same place; after that, the strip is greyed and says that
    line. Room kinds have their own lines ("Boss battles with friends earn up to 30 coins a day.", …; "You've earned today's 30 coins,
    shared with solo games.").
  - A game that paid nothing with the day not full (under a counted minute) says "This game was too short to earn coins.", with no (i).
  - A line that says such games don't earn coins (an old result from Dec 3 to 5, or the allowance off) opens its card in the matching
    "don't earn coins" form.
  - Each of those lines has an (i). Tapping anywhere on the strip opens the app's normal card (the sign-up prompt's card, not the blue
    one): "Coins can also be bought with real money, and we can't check a game played only on your device, so solo games pay just a few
    coins a day."
  - The waiting levels' and streak prizes' lines, the streak note and the Coin Boost Crate now say "a game that earns full coins". The
    Handbook's XP and coins lines and the internal handbook are updated to match.
- Docs: `docs/decisions/2026-12-05-solo-coins-small.md`, plus the accounts, bosses, Battle Tower, payments and shop area pages.
- After the review (`notes/review-solo-coins-small.md`, N1 to N6): the fixes above, the five server comments that still said "no coins",
  and the daily maxima in the internal handbook and `accounts.md` (600 in all from those games, plus up to 30 from games on one device's
  word). The rooms' "used up" line is "…, shared with solo games." rather than the brief's "…from solo games and games like this.",
  which is 67 letters and would take three lines of the strip on the narrowest phone (recorded in the decision note).

## Stills (branch `claude/director-notes`, `notes/assets/solo-coins/`)

- Mockups: `mockup-phone.png`, `mockup-computer.png`.
- Key sizes (all 8): `key-sizes-A-paid.png`, `key-sizes-B-earned.png`, `key-sizes-C-info-card.png`; close-ups of the strip at 360,
  1366 and 900: `strip-closeups.png`.
- The game that uses up the 30, at 390: `n4-used-up-390.png` (and `n4-used-up-390-strip.png`).

## Tests

- `npm run typecheck` passes. All unit tests pass: 8,511 passed, 2 skipped.
- e2e locally (phone): `xp.spec.ts` and `xp-rewards.spec.ts` all pass (16); the level-up test also passes on desktop; the streak tests
  in `quests.spec.ts` pass.

### Checks changed (old → new)

- core `play-coins.test.ts`: "a game on one device's word: none, its kind the reason" → every kind pays from the day's 30, held to it,
  then none. A fair-play hold now reads "held" ahead of the kind.
- core `play-coins.test.ts` (review fixes): the view's `info` is `{ kind, pays }` (was the kind); a game that paid none with the day not
  full: "No coins this game." with the (i) → "This game was too short to earn coins." with none; the rooms' used-up line "… from games
  like this." → "…, shared with solo games."; 12 coins with the day full: the "earn up to" line → the "earned today's" line.
- core `xp.test.ts`, server `rewards.test.ts` and `streak.test.ts`: "earns coins" → "earns full coins".
- server `rewards.test.ts`:
  - probe 1: device coins none → the day's 30 once, with `play-solo` the only coin op.
  - the replay test: coins 0 → 30.
  - the levels-wait tests: none → 22 coins (and 8 for the lone raid, since the allowance is shared).
- server `match-end-save.test.ts`: a raid of one, none → 22 coins as `play-solo`.
- server `coin-boost.test.ts`, `play-coins.test.ts`: `coinDayOf` now answers `solo: 0` too.
- e2e `xp.spec.ts`: the level-up game's coins 0 → 22, and the strip's why line → its new line. The strip test's account coins 0 → 22.
- e2e `xp-rewards.spec.ts`, `quests.spec.ts`: "earns coins" → "earns full coins".

No check was removed, and none of the changed checks guards a rule in `docs/rules/eric.md`.

### New checks

- core: the strip's view for these games (paid, used up, switched off), the line lengths and the card's words.
- core: the game that uses up the 30 (its count with the "earned" line; one short of it keeps "earn up to"), and an old row's card in its
  "don't earn coins" form.
- server `play-coins.test.ts`: every kind draws from one allowance, separate from the 300, with no bonus; eight games landing at once
  pay exactly 30; the next XP day pays again.
- e2e `xp.spec.ts`: the (i) opens the card, OK closes it, and the strip's box stays the same.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvjoWDjK4LtvNLNkZf
