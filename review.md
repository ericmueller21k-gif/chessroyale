# The boss battle's rules engine: an outsider's review

Reviewed at `main` 0a076cac (Dec 3, 2026). Read: the board layer, the dispatcher, the runner, the bosses' modules where a
finding led, the lobby's boss paths, `solo-check.ts`, the kit. Probes are in `probes/` (copy them into `packages/chess/test/`
and run `npx vitest run packages/chess/test/zz-probe-findings.test.ts`). All six tests there fail today; each failure is a finding.

**What held.** The kit's own invariants, run far past CI's length (50 to 60 crowd moves; CI plays 16 to 20): 126 one-boss
battles, 154 pairs and 60 threes with Stockfish as referee. No crash, no soft-lock, no illegal position, no stuck step. One
failure (finding 3). The board layer is small, pure and right. I found no combination of bosses that breaks a floor.

## 1. The gaping issues, worst first

1. **A boss's power steps rest on the host device alone, in matches that still count as vouched.** His move is checked by a
   second device; his steps are not (`lobby.ts:2358`, "no other step"), the host's answer goes straight to `applyStep`
   (`lobby.ts:2811`), and nothing calls `unvouch`. The host is the first connected device that says it is a computer
   (`pickHost`, `lobby.ts:1179`; `device` is the client's word). A changed client answers `"wait"` (the pass guard,
   `base.ts:153`) to every whole-turn power and is believed every time, with no cap; for any other step it may pick the
   candidate worst for the boss, and send the extras it likes (drag, line-up, balloon square, hoops, crease, storm).
   Probe 1: 46 of Alfil's fusions, 6 Carrot Patch casts and 2 of Chandy's queen locks canceled that an honest host lands.
   A raid's result, its ranked points and its tokens then follow.
2. **The judge scores plain chess on a board the powers have changed.** The engine is given only the FEN
   (`runner.ts:1043-1066`); marks only filter which moves are candidates. So the reply it fears may be one a wall, a hold or
   a shield forbids (your own page says so: god-king.md, "The judge's numbers are plain chess's"). You fixed the Last Stand
   for this and nothing else: the round's scores stand, the boss's strike takes its victim from them (`match.ts:929`), and
   the final placing uses them. Trigger: put your queen where only a rook behind Big Boy's tower "attacks" it; you are
   scored as if you hung her. Every turn with a mark binding the boss is affected.
3. **Alfil's Mammoth Slam hands the bosses an instant queen.** `slamCandidates` (`alfil.ts:273-297`) guards check and
   nothing else: it lifts your bishop off f1 with his pawn on f2, and f2-f1=Q is the next move. This is the kit's invariant
   5 (#273) and Hopper's own "No instant queen (Eric)". Probe 4a: tiger + hopper + alfil, seed 9016, deterministic. Alfil
   alone can do it too; it needs only a pawn of his on your second rank behind a knight or bishop.
4. **The server's replay refuses an honest solo battle, and takes a forged one.** `checkSoloLog` counts a repetition through
   a pass (`solo-check.ts:178-184`, refused at `:203`); the runner counts from the latest base only (`rules.ts:459-470`), so
   it plays on. Probe 4b: gardener, seed 7078, a full 60-move battle: "an illegal board", so no XP, coins or token. Probe 2a
   is the same in nine plies. The other way: a base may name any position, so one base and one move is "a win the boards
   show" (probe 2b: `{ ok: true, won: true }`). Your decision file accepts made-up games; it assumes a chess program is
   needed. None is.
5. **You can checkmate Chandy and lose.** By design (Nov 26), but look at the number: a mate, then no input for the
   Dodge's three rounds (a look away, a dropped connection), loses 193 of 200 battles (probe 3; `chandy.ts:894-903`, a
   square from the seed, 8 of 9 a hit, two hits lose). A won game should need no further input to stay won.
6. **A solo tower floor is won by one POST after 10 seconds** (`soloWinMinSeconds`, `tower.ts:736`), and that win unlocks
   the Stranger (`tower.ts:194`) and sets the best. Known as "the device's word"; the unlock is the part that leaks. A
   party's battle is the same: an answer the turn can't play becomes chess.js's first legal move (`runner.ts:1736`).

## 2. Promised, and not done

- **Handbook: "He fights on your side in every boss battle… Last Stand: once a battle."** Never on a tower floor
  (`runner.ts:1319`), never in the first five moves, never while any mark is on the board, never against the Hidden Boss.
- **`boss-powers.ts:11`, `base.ts:10`: "The judge plays by the same rules."** It picks from the same moves. It scores
  them by other rules (finding 2).
- **`rules.ts:455`: "from the latest one: no position before it can come again."** False for a pass, and `solo-check.ts`
  says so in its own comment. Threefold repetition, which the runner lists among its ends, can't be reached across any
  board edit; only the 60-move cap ends such a game.
- **`solo-check.ts:16`: "a real game always passes."** Seed 7078.
- **Handbook: "its ultimate when its rage meter fills."** Chandy's comes from your mate, Wrangler has none on a floor, a
  floor of three allows one each. The sentence needs a "usually", or the rules need fewer exceptions.

## 3. What doesn't earn its place, and what's missing

- **Several bosses "each run as alone" by swapping `state.boss`** (`asBoss`, `turnOf`, `runner.ts:2519-2535`, the state
  identity test at `:2532`). It works, and it is the most fragile code here. `ultimateNow` has had no user since Nov 26 and
  still threads through `prepareSide`, `focusNow` and a `structuredClone` of the match (`sideLimits`). Delete it.
- **Three ways to stop a move** (the layer, `crowdFilter`, `bossStops` with `sideStops`), and `stopReason` works the reason
  out a fourth time. The layer was built to be the one.
- **Tracking pieces by square** (the hidden rook, split halves, Tusks pawns, elephants, gold) costs `followMove`,
  `followBoard`, `followedBy` and kit invariant 8. A piece id in the layer's piece marks would retire all four.
- **Bases have three readers** that count repetition three ways (`gameEndWith`, `solo-check`, Chess960's). One function.
- **The kit pulls the admins' trigger every turn**, so it mostly tests a battle no player gets (seed 7078: he waters ten
  turns running). Play the natural meter too.
- **Missing: one runtime gate for a power's board edit.** The kit's position checks exist only in tests; each boss
  re-implements part of them (Birdie has the promotion guard, Alfil's Slam doesn't). One `setBoard(b, fen)` that refuses a
  position the kit would fail, so the power fizzles, makes the next such bug a non-event.
- **Missing: a long fuzz on a schedule.** Twenty minutes on four cores found findings 3 and 4.

## 4. The one change I'd make first

Stop taking a power step from one device in a match that counts. Today: one line, `unvouch` when a step's answer (or
`"wait"`) stood on the host alone. Then send the step's ask to the checker and settle it as his move is settled: the
candidates are already the same on every device, and the engine server decides when two answers differ.
