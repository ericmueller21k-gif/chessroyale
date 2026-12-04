# Review: #1243, claude/audit-party-pay (192c3234)

**Verdict: fix first: a tower party floor's coin strip says "Boss battles with friends don't earn coins." to players who joined strangers from the clerk's open list (P1, copy only; the pay logic is right).**

Independent review, full lane (money). I read the diff before the decision note and the triage, then checked them against what I found.

## What I ran

- `npx tsc` for core, server and app: clean.
- `npx vitest run packages/server packages/core` on the branch: 177 files, 2,954 tests, all pass.
- The app's `handbook.test.ts`, `internal-handbook.test.ts`, `coin-screen.test.ts` and `tower-xp.test.ts`: 105 tests, all pass.
- The fix reverted (`lobby-do.ts` and core's `play-coins.ts` from main): both changed tests fail ("SOLO_PAY's rooms" in `xp.test.ts`, and the
  strip's kinds in `play-coins.test.ts`), as they should.
- Guard tests: neither `xp.test.ts` nor `play-coins.test.ts` guards a rule in `docs/rules/eric.md`. The "SOLO_PAY's rooms" test's two
  `toBeNull()` checks became `"party"` and `"room"`; that is the intended change, and the decision note lists it.
- I searched the e2e specs for coin or token checks in the tower, the boss party and the Hidden Boss's room: there are none, so this
  shouldn't move e2e.

## What holds

- The fix matches the finding. `bossCheckers` draws no checker for any party, so every boss move in a tower party floor and in the Hidden
  Boss's first phase is the host device's alone. `soloPayRoom` now answers `party` for a tower party floor and `room` for his room, so
  `lobbyXpGame` sets `soloPay`: no play coins and no bonus (`gameCoins` returns none with that kind), no boss token (`writeResult`
  skips `countBossBattle` for any `soloPayRoom`), and the levels wait (`SOLO_PAY.levelsWait`). XP stays under the solo caps, since the
  room is `unvouched` already.
- The Hidden Boss's second phase is played by the engine server, but the fight is one result and his first phase decides whether you get
  there, so paying nothing for the whole fight is right until the server plays phase 1 too.
- `rec.party` with neither `room` nor `tower` still answers `party`, as before; a raid's `alone` rule is untouched.
- The stored kind is read back by `readPlayCoins` through `isSoloPay`, which now knows `room`. `COIN_NONE_LINES` is a
  `Record<CoinNone, string>`, so the new kind can't ship without a line. A revert later would only drop the reason on rows already
  written with `room`; nothing breaks.
- The crates on floors 25, 50, 75 and 99 still pay. The director's notes record Eric's call on Dec 4 at 16:20: keep them (option a). I
  agree they're bounded: once an account and floor, ever, and items can't move between accounts.

## Findings

### P1 (fix first, copy). A tower party floor's strip line says "with friends"

`packages/server/src/lobby-do.ts:1005` answers `party` for a tower floor, so its strip shows `COIN_NONE_LINES.party`
(`packages/core/src/play-coins.ts:235`): "Boss battles with friends don't earn coins." But a tower party is often made of strangers: the
clerk lists open parties ("Ann is looking for 3 more to climb the Battle Tower", `townOpenParties`, `docs/areas/battle-tower.md`). The
decision note gives the Hidden Boss's room a neutral line for exactly this reason ("its four players can be strangers"). Before this PR
a tower floor paid coins, so no line showed; this is new text a player reads.

Scenario: Bo joins Ann's tower party from the clerk's list, they win floor 12, and Bo's result says "Boss battles with friends don't earn
coins."

Suggested fix: a kind of its own for the tower, `tower`, with the line "Battle Tower floors don't earn coins." That matches the
Handbook's new line ("Battle Tower floors earn XP and your daily crate, but no coins or boss tokens.") and the solo tower's reason. It
touches `SoloPay`, `isSoloPay`, `COIN_NONE_LINES`, `soloPayRoom` and the two tests. If the director prefers no new kind, answering `room`
for the tower too gives the neutral "This boss fight doesn't earn coins.", at the cost of a stored kind that no longer names one room.

### P2 (docs). Record Eric's crate call

`docs/decisions/2026-12-04-audit-party-pay.md:20` says Eric "is already being asked" and that the crates are "the director's call", and
`docs/areas/battle-tower.md:311` says the same. Eric decided on Dec 4: keep them (option a). Both lines should say so, with the date, so
the next reader doesn't reopen it.

### P3 (follow-up, no change here). Flip it back in one place

When the server plays these bosses (the solo-pay design's PR 3), `soloPayRoom` must stop answering `party` and `room` for these rooms.
The decision note says "until our server plays their bosses", which is right. It would help that PR to leave a pointer in the design
note (`notes/design-solo-pay-server-bosses.md`) that `soloPayRoom` and the "SOLO_PAY's rooms" test are where the flip happens.
