# Tower party floors and the Hidden Boss's room pay as a Boss Battle party (Dec 4, 2026)

The outside audit of Dec 4, finding 1 (`notes/audit-pass1-triage.md` on `claude/director-notes`). Eric passed the audit on with "do
nothing with it if nothing makes sense"; this one did.

**What was wrong.** No checker is ever drawn from a party (`lobby.ts` `bossCheckers`), so in a Battle Tower party floor and in the Hidden
Boss's room (his first phase) every boss move is the host device's alone. On Dec 3 these two rooms were left out of `SOLO_PAY` because
our server was to play their bosses (the solo-pay design's PR 3, [2026-12-03-solo-pays-little.md](2026-12-03-solo-pays-little.md)).
That isn't built yet, so a modified host with a second account could farm play coins, boss tokens and level rewards on every floor: the
same farm the Dec 3 decision closed for Boss Battle parties.

**What changed.** `soloPayRoom` answers `tower` for a tower party floor and `room` for the Hidden Boss's room, until our server plays
their bosses. They pay XP under the solo caps, the daily reward and quests as before, but no play coins and no boss token, and the levels
they reach wait for a game that earns coins. A tower floor's strip line is "Battle Tower floors don't earn coins." (its party can be strangers from the clerk's list, so not "with
friends"; the review of #1243, P1), and the room has its own, "This boss fight doesn't earn coins.", since its four
players can be strangers and the game never names him. The Handbook's line now says Battle Tower floors without "you climb alone".

**What stayed, and why.**
- **The tower's party crates** (floors 25, 50, 75 and 99) still pay. Holding them until a run is checked would pay none at all today,
  since every party floor is unchecked. They're 4 an account, once ever, and items can't move between accounts, so a cheat gets at most
  their own 4. Eric decided on Dec 4 to keep them (the triage's option a).
- **The squad best and the Stranger's unlock** rest on the host's word, as a solo floor's rest on the device's. There's no tower
  leaderboard, and a boss-flagged player's bests are hidden on their profile.
- **The boss results guard** still weighs only battles fought alone: a party's result isn't one player's.

Tests: `server/test/xp.test.ts` ("SOLO_PAY's rooms": the tower party and the room `null` → `tower` and `room`), core
`play-coins.test.ts` (the two new kinds and their lines). When our server plays these bosses, `soloPayRoom` and that test are where
the rule flips back.
