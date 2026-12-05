# Brief: independent review of #1255 (solo games earn up to 30 coins a day)

Opus, effort high, read-only, about 45 minutes. Full lane (coins and wallets). Branch claude/solo-coins-small; the brief it answered:
notes/briefs/solo-coins-small.md; the PR body notes/pr-body-solo-coins-small.md; stills notes/assets/solo-coins/ (all on
claude/director-notes). Eric (Dec 5) asked for "1 to 2 boss games a day and earn a small amount of coins", then a "you've reached"
message; the director set `SOLO_PAY.coinsPerDay` 30. The helper widened it to every game on one device's word (device, party, alone,
room, tower), all sharing the one 30. Check:
- The cap can't be passed: the server guard (one statement on the XP day's `play-solo` sum), concurrent claims, replays of the same
  ledger id or op, day rollover, kinds mixed, a fair-play hold, accounts not signed in.
- Nothing else pays more than before: boosts, the day's 300, levels (they still wait for solo games), boss tokens 0, streak prizes,
  crates and keys.
- The strip and the (i) card: the words match the rules on every kind, greyed once used, every key size, nothing shifts.
- Handbook and area pages match the code.
Run the touched unit tests and xp/xp-rewards specs. Write notes/review-solo-coins-small.md on claude/director-notes: verdict first,
findings with severity, where and the fix. Don't push to the PR branch.
