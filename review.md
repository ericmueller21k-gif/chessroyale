# Review of PR #1204, "Solo pays little" (full lane)

Reviewed at `ec686721` (`claude/solo-pay-server-bosses-1`) against `origin/main`, read-only. Independent review, effort xhigh, Dec 3, 2026.

## Verdict: SHIP

The PR does what the brief and the design's section 3 ask, and does it correctly. Every path where the device reports the result pays
no coins and no boss token. No room with real people in it is caught by mistake. Waiting levels are paid once and none is lost. Both
`satisfies 0` guards fail the typecheck on a positive number. I found no Must.

Two Shoulds need the director before sales open (PR 12). Neither is a slip in the code as briefed:

- **S1:** the "raid alone" rule is beaten by a second account that leaves before move 1. The PR's own changed test does exactly this.
  The minimum fix is one line.
- **S2:** "levels wait" defers the level rewards without capping them. After 12 device-only days, one room game pays 20 crates, 20
  keys and 2 boss crate picks. That is worth more than the coins this PR removes.

I'd put S1's line and N4's Handbook line in this PR. S2 is a call for Eric.

## What I checked, and how

- **Every result the device reports.**
  - `POST /api/results`: always `soloPay: "device"` (`packages/server/src/api.ts:1172`). That covers a resent result, a tower floor
    (`tower: true`) and a party copy played alone. A result posted twice for the same `game` finds its solo game ended, so it gets
    `xp: null` and nothing is paid.
  - `/api/boss/solo/finish` always answers `token: null` (`boss-tokens.ts:189`).
  - `/api/tower/floor/finish` writes no ledger leg at all.
  - `grantXp` is the only place that pays levels (`payLevels` at `xp.ts:510`, and nowhere else). It doesn't call it for a SOLO_PAY
    game.
  - The coin boost is skipped when the coins answer `none` (`xp.ts:497`). Probe 1 shows the 120 boost minutes still there.
  - The daily reward pays XP and a crate, and quests pay XP, crates, keys and a daily's drop (a Coin Boost Crate or Crate Bonus). None
    of them pays coins or tokens (`rewards.ts` `dailyOp`, `quests.ts:326-336`). They are kept by design.
  - No other ledger writer (claw, residents, locker, events, Squads, purchases) takes a device's result.
- **Rooms.**
  - `rec.party` is only ever a Boss Battle party's `PartyLobby`. Its `tower` and `room` flags are set when the room is made
    (`boss-party.ts:27`, `live-hub.ts:426`), so tower party floors and the Hidden Boss's room are never caught.
  - A party never draws a checker (`lobby.ts:2383`), so "party" doesn't depend on who joined or when. A second person who joins late
    changes nothing, which is intended.
  - A raid that loses its checker to a blip keeps the checker in `humans` (or in `left` as `away`), so it counts as two people and
    keeps today's rule (unit-tested in the PR).
  - A 50 v 50 or Classic room of one isn't touched, as the PR body says.
- **Levels wait.**
  - `owedLevels` scans every level from 2 up and pays the lowest 20 owed in a game (`rewards.ts:125-134`), so nothing is lost. My
    measurement (12 device days, then one room game) pays all 20 waiting levels once. The game after it pays none.
  - A deleted account: waiting levels are only XP and have no rows of their own, so Delete account and the download have nothing new to
    handle.
  - A guest's merge: PAID_LEVELS unions the guest's paid levels, and the guest's waiting ones become the account's levels from the
    added XP (levels are a flat 500 XP), so none is paid twice or lost. In production guests earn no XP anyway (`signedInOnly`).
- **The guards.** I set `SOLO_PAY` to `{ coinsPerDay: 5, tokensPerDay: 1 }` in a scratch copy (not pushed). `tsc` failed in core,
  app and server at `play-coins.ts:20` and `boss-tokens.ts:194` (TS1360), then passed again once reverted. Removing `as const` fails
  too, since `number` doesn't satisfy `0`. Even with the guard gone, a positive number would pay nothing: `gameCoins` returns no coins
  whenever `soloPay` is set.
- **What players see.**
  - The three strip lines are each 44 characters or fewer.
  - The card's `waitLine` reads plainly for 1, 2 and 20th-level cases. "Already in your inventory." shows only when something went in.
  - The Handbook test keeps "device" out of the Handbook.
  - I found no other screen or Handbook line that promises solo coins or tokens: town, tower, claw, Crates, the boost crate ("only
    counts down while you play a game that earns coins") and the coin pop-up's "Play to earn".
- **Ran:**
  - `npm run typecheck`: passes.
  - `vitest` on the six touched test files: 127 passed.
  - The PR's ledger-do raid test, with a log added in a scratch copy: Bo's leave is recorded `early`, and Ann gets her token.
  - The probes below.
  - CI: `check` is green; the full e2e was still running when I looked.

## Findings

### S1. A raid with a second account that leaves before move 1 isn't "alone"

`packages/server/src/lobby-do.ts:912` counts every seat in `rec.left`, including `how: "early"` (left before the match began,
`lobby.ts:1674`). The PR's xp test asserts that on purpose (`packages/server/test/xp.test.ts:332-335`, "one left early counts too").

**Failure:** Ann and her second account Bo join a private raid. Ann presses START and Bo resigns at once. `soloPayRoom` answers null,
so Ann's game pays today's rule: a boss token, coins under the solo cap and her levels at once. This is the pay the director's call 1
removed. Nobody but Ann's device played or checked the boss. It is the party farm with one extra tap.

The PR's own `packages/server/test/ledger-do.test.ts:123-171` was changed to do exactly this ("Bo ... resigns") so that Ann still gets
her token. I ran it with a log: Bo's leave is `early` and Ann's ledger holds the token.

**Fix (one line):** leave `early` seats out of the count, as `ranked()` already does (`lobby.ts:4737`:
`(this.r.left ?? []).filter((l) => l.how !== "early")`). A stranger who left before move 1 never checked a boss move, so the raid
really was one person's. The ledger-do test's Bo would then resign after move 1, or stay.

**Limit to write down:** a second account that leaves after move 1 still looks the same as an honest checker who dropped. That is the
cost of the director's choice to protect honest blips (keyed to the room's kind, never to `unvouched`). The decision note should say
so in a line, beside the levels-wait limit.

Probe: `probes/packages/server/test/review-solo-pay-1.test.ts`, "probe S1" (fails on the PR).

### S2. Levels wait, but one room game pays 20 of them

`packages/server/src/xp.ts:506-510` with `rewards.ts:129`.

**Measured** with "measure S2" (it passes and prints): 12 XP days of device games at the solo caps give 19,800 XP (level 40). Then
one 12-minute room game pays all 20 waiting levels at once: 20 Winter Crates, 20 crate keys and 2 boss crate picks.

Per device day that is about 1.65 keys, 1.65 crates and 0.17 boss crate picks. At shop prices (key 100, crate 75, boss crate 200)
that is about 325 coins of value a day. The 216 play coins this PR removes were worth less. The design's own section 3 calls level
rewards "the biggest leak" and its table shows keys going "about 2 → 0". In practice they go from about 2 a day to about 2 a day, cashed
every 12 days.

The PR body and the decision note say "a farmer also has to play a real game now and then", so this is disclosed and isn't a slip in
the code. But Eric's option 2 reads "no coins, crates, keys or tokens past a small cap", and `payments.md` now marks the money review's
issue 1 "Closed".

**For the director to put to Eric before PR 12:** is about 1.65 keys a day, deferred, the "small cap"? If not, here are two cheap
shapes:

- A room game pays at most a few waiting levels beyond its own, so cashing in takes room play in proportion.
- Or levels reached on device XP pay their crate but not their key.

Either changes rewards for honest solo players too, so it is Eric's call.

### N1. The card's promise is late when more than 20 levels wait

`packages/core/src/xp.ts:115` (`waitLine`) with `rewards.ts:129`.

**Failure:** an account that played only on its device for weeks has 22 paying levels owed. Its next device game reaches level 46. The
card says "The crate and key from leveling up come with your next game that earns coins." The next room game pays levels 2 to 40, and
level 46 comes a game later. Nothing is lost.

**Fix:** say "games" when the owed count before the game is over `XP.levelsPerGame`, or leave it as it is.

Probe: "probe N1" (fails on the PR).

### N2. Tower party floors and the Hidden Boss's room with one member keep today's rule until PR 3

A party room starts after `BOSS_PARTY.joinWaitSec` (30 s) with whoever came (`lobby.ts:1062`).

**Failure:** a Battle Tower party (or the Hidden Boss's room) whose other members don't come is a one-person room. Its boss runs on
that one device unchecked, and it pays a token, solo-capped coins and levels at once. That is the "alone" farm under another flag.

This is the director's call to leave these to PR 3, which plays their bosses on our server. Worth a line in the decision note so
it isn't forgotten if PR 3 slips.

### N3. No e2e now checks a real coin grant end to end

`e2e/helpers.ts:775` `showSoloCoins` puts coins into the solo answer, and `xp.spec.ts` / `perf.spec.ts` now check the strip against
those. Until now `xp.spec.ts` was the one place that checked "the server paid 22, the account holds 22 and the strip says 22".

The unit tests still cover room coins (`rewards.test.ts`, `match-end-save.test.ts`). A follow-up could add the account's coins and the
strip's `data-total` to an existing two-player raid spec.

### N4. The Handbook's coins line is no longer true as written

`packages/app/src/handbook/content.ts:435` keeps "Games that earn XP also earn coins, up to 300 a day, with a bonus for wins." The next
line says games against bots, boss battles you fight alone and tower floors you climb alone "earn XP ... but no coins".

The design's section 12 replaced that line instead of adding an exception after it. The internal handbook does the same:
`packages/app/internal/faq-content.ts:1341` / `docs/internal/handbook.md:675` say "every game that earns XP also earns coins ...
(nothing for leaving, a test game, a guest, or an account fair play is reviewing)", and that list leaves out the new cases.

**Suggested wording:** "**Most games that earn XP also earn coins,** up to 300 a day, with a bonus for wins." This keeps the next line
as the exception, and the Handbook test still passes. The internal list should add "a game on your device, a Boss Battle party, a boss
raid on your own".

Probe: `probes/packages/app/test/review-solo-pay-1.test.ts`, "probe N4" (fails on the PR).

## Probes

Copy each file from `probes/` to the same path on the PR's branch, then run:

```sh
npx vitest run packages/server/test/review-solo-pay-1.test.ts packages/app/test/review-solo-pay-1.test.ts
```

On `ec686721` the results are: probe S1 fails (`null`, expected `"alone"`), probe N1 fails (the next room game pays levels 2 to 40,
not 46), probe N4 fails (the XP section matches "Games that earn XP also earn coins"), and measure S2 passes.

The probes change no code under review.
