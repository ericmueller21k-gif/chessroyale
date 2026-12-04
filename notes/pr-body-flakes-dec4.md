# Two flakes from main's run at 1d502f6b: the coin pop-up asks once the account is in; the kept-game test plays without the Blizzard

**Lane:** targeted (a screen's load, two e2e tests). Area specs: `e2e/profile.spec.ts`, `e2e/xp.spec.ts`.

## What changed

- **The coin pop-up (app bug, `screens/Coins.tsx`).** It asked `GET /api/buy` the moment it opened. On a new device, a tap on the shop's coin count before the guest account was made got "No account on this device yet." in the line box for good, with no heads-up and every pack greyed. It now asks once the account is in, and again if the account comes in after a failed load.
- **The kept solo game's test (`e2e/xp.spec.ts:568`, the test).** The failing run's battle really ended: "Defeat, Ginger wins", through the normal end (not a resign, not on time), before the second reload, so no reload or Resume race. The test plays the engine's best moves, which fill Ginger's meter soonest: in 24 measured games the Blizzard was warned within the 12 turns in 13 and landed inside them in 3. On those turns you can move one piece, then four or five, and he can mate. The test now plays with `?ult=0`.

## Player-visible

- The coin pop-up shows "Loading…" until your account is in, then the heads-up and the packs. No new text.

## Changed checks (old → new)

- `profile.spec.ts` "the coin heads-up": the small phone's pass tapped the coin count whenever the page let it → it holds the account's load until the pop-up is up, then lets it in; adds: the line box never says "No account". The tablet's pass is unchanged.
- `xp.spec.ts` "a solo battle left mid-game": `/?debug&boss=gingerbread` → `/?debug&boss=gingerbread&ult=0`; adds: the battle started after the reload has `bossNoUltTest` too. Every other check is unchanged.
- `xp.spec.ts` `yourTurn` (used by `playOwnMoves` and that test): waited 60 s for "play" → the same wait, but a battle that ended fails at once with how it ended (result, board, mate or not, moves, powers).
- No guard test of `docs/rules/eric.md` changed.

## Proof

- Coin pop-up, 30 runs each on 6 workers. Before the fix: the old test failed 6 of 30, the new check 30 of 30. After: 0 of 60.
- Kept game: not reproduced (64 games as before under load, none ended early). The changed test passed 4 of 4 with 10 workers on 4 cores. `yourTurn` on a `?mate=1` battle reports `"bossResult":"boss"`, `"mate":true` and the moves.
- Typecheck (app, e2e) clean; `packages/app/test/coin-screen.test.ts` 11 of 11.

## For the director

- H2 (boss-powers:379, recluse:116, zebra:89) looks like the same kind: a real loss the test didn't plan for, not the app stopping early. A Super Freeze still falls inside this test's turns in about half the games; one turn of it has not ended a game in 64.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtyEqEBSGrpNUfByNv
