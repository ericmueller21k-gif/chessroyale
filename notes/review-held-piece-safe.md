# Review: held pieces are safe (#1241, `claude/held-piece-safe` at b4110f52)

A fresh read-only pass in the boss lane (xhigh), about 30 minutes, on Dec 4. It covers correctness only. I ran `held-safe.test.ts` (18/18 pass) and two scratch tests of my own, which I deleted afterwards.

## Findings

### 1. Bug (narrow window): when the two devices' answers differ, the server plays the barred capture and strikes the device that followed the rule
`packages/server/src/lobby.ts` `bossServerScored` (about lines 2679-2689) knows nothing about the swing. When the two answers differ, the move better for him plays, and the worse one's device gets a strike when the gap is at least `BOSS_CHECK.throwLoss` (0.8).
- The scenario: the host runs the new app and bars a held-pawn capture by the swing. The checker is an older app (a tab left open across the deploy; the protocol comment says an older app ignores `held`) or a tampered device, and it plays the capture. `bossMoveOk` passes it, because the hard rule allows a pawn capture without check. The engine server scores the capture higher, so the capture plays.
- Confirmed with a scratch test (raid, Ginger, `2k5/8/8/2q1r3/3P4/8/8/7K b`, d4 held, p1 `c5a7`, p2 `c5d4`): "the engine server's scores p1 0.500, p2 1.000: p2's plays". With the engine server scoring the capture at 0.95 and the other move at 0.1, the log reads "judge strike: RAIDS p1 1/2: its boss move was 85 points worse". The device that followed the rule is struck, and two strikes bench it.
- A gap that size is exactly the "crazy winning" capture the swing exists to bar.
- Fix (cheap, no extra engine call): in `bossServerScored`, when the turn isn't a step and `runner.bossHeldPawns()` is set, run `swingBarred(fen, <the two scored moves>, held)`. If the better move is barred against the other, play the other and strike nobody.
- This touches strikes (fair play), so the director may want the fix in the full lane.

### 2. Risk (tower floors only): Big Boy's bounce can move a held piece off its recorded square
The bounce comes at the start of his turn, after the crowd's move has set `heldSafe`. `bounceCandidates` (bigboy.ts:358) ignores held marks, and `heldSafe.squares` isn't remapped. On a floor Big Boy shares with a holder (Ginger, Boingo, Moo, Folio, the Stranger, Chandy), a held queen thrown to a new square loses its protection for his move right after. I found no exclusion in BATTLE_TOWER that keeps those bosses apart.
- The kit's invariant 10 records squares the same way, so it can't see this.
- Fix: skip the `heldSafe` squares in the bounce's candidates, or note it as a known gap.

### 3. Nit: Folio's Revision leaves the crossed-out turn's held set in place
`heldAfter` runs after `afterCrowdMove` (runner.ts finishRound). After a Revision (the board goes back to before Folio's move and Folio replays its best), `heldSafe` therefore holds the crossed-out turn's kept pieces, not those of the crowd's last real turn.
- The same squares hold the same crowd pieces in both positions, so it errs on the crowd's side.
- A piece held only on the turn before can be taken by the Revision's move. This is very rare, so I'm only noting it.

### 4. Nit: `nextBossForm` carries `heldSafe` into the next form
runner.ts about 2321: `...rest` keeps `heldSafe` (stale but inert, since `at >= 1` while crowdMoves resets to 0, and the next crowd move overwrites it). Stripping it with `barred` and the others would be cleaner.

### 5. Nit: the screens don't say why he took a held piece
`bossStopped` and `sideBossStopped` (boss-powers.ts 304, 615) read only `bossLimit`. When the lift lets him take a held piece (his only move), `bossLast.through` is null, so the screens give no reason. This is cosmetic.

### 6. Nit: the hard rule is enforced in the Hidden Boss's phase-1 server move, but the swing is not
`hisSearched` (lobby.ts about 3025) calls `bossMoveFromScores` and `mateFirst` without `held`. Only the swing is missing there (`allowed` already applies the hard rule), and it matters only if phase 1 ever has holds.

### 7. Nit (tests): the en passant check in `held-safe.test.ts` tests nothing
`takesHeld(ep, "d4e3", ["e4"])` is false whether or not `takenSquare` finds e4, because a held pawn taken without check is allowed either way. An en passant capture of a held pawn also can't happen in play: the pawn that just double-stepped moved, so it wasn't held. Test `takenSquare` directly, or drop the check.

### 8. Nit (tests): nothing checks the online swing path end to end
No test checks that the server's boss request carries `held`, or that `net.ts` passes it to `bossMoveFrom`. One line in the new boss-check test would close it: `L.last("p1", "bossRequest")!.held` equals the held pawns.

## Checked and fine

- **Every picker path filters:**
  - Solo and the kit go through `playBoss`: `paintHeld` (from `bossAllowed`) plus `bossHeldPawns`.
  - The test switches mate, paint and grab read `bossAllowed`.
  - Maia's pick goes through `humanBrainMove` with the narrowed `allowed`.
  - `bossMoveFrom`'s last check uses `searched.allowed`.
  - "best" (Full Moon, best replies) goes through `bestReplyFrom` with `held`.
  - `net.ts` passes `held`.
  - The server's `bossMoveOk`, `playChecked`, `hisSearched` and `hisQuick` all read `bossAllowed`.
  - `applyBossMove` refuses the capture.
  - The extra moves (Dash, Hollow, Hopper's double hop) are quiet by `extraMoveCandidates`, so they never capture.
- **Recording and clearing:**
  - finishRound counts the kept pieces before `applyRound` and sets them after the move lands.
  - The Last Stand and running out of time clear them.
  - The funhouse records them on both `playStep` and `landStep` (the double call is idempotent). The lobby lands steps through `applyStep`.
  - `heldSafe` is a shared field (not in `BOSS_OWN_FIELDS`), so focus swaps on floors of several keep it.
  - `snapshot()` stores the state whole, so a rejoin or a restore keeps it.
- **No deadlock:**
  - `bossMovesUnder` never returns an empty list.
  - `swingBarred` bars only when a scored move that takes no held pawn exists, so the narrowed list is never empty.
  - The `only` re-ask with a held-pawn capture bars nothing.
  - `cpFromExpected` is clamped, so the swing never compares NaN.
- **Protocol:** `held` only narrows the device's own choices, and the server never reads it back from a device. An older app ignores it, which is finding 1's window. An older server sends no `held` and has no hard rule either, so the two stay consistent.
- **Tests:** the HOLDS battles exercise each hold, with the copy's `bossAllowed` and `applyBossMove` refusing the capture. The kit's invariant 10 compares the kit's own count with `heldSafe`.
