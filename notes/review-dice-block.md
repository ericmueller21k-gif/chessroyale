# Review: #1305, claude/dice-block (ea9bea42)

**Verdict: MERGE AFTER FIXES.** The roll itself is sound. The odds match the settings and the brief, and a face or move that can't land
is never drawn. Every roll comes from the server's seed, and a party's seed never reaches a device. The host can only pick one of the
room's own candidates. Each board edit leaves a legal position, and the held pieces' rule is mirrored and wears off on time.

Three things must be fixed first, all found by rolling against bosses whose powers are live. The PR's runner tests roll with every
power off (`triggerFrom: 99`, `test: ""`) and against three bosses only:
- **B1:** a piece face that lands while Alfil's Mammoth Slam has your pieces in the air makes a position the engine refuses when they
  come down (nine white pawns).
- **M2:** the boss moves can catch, name or move pieces that other bosses' powers hide or track. They reveal Smudgy's hidden rook and
  pieces under Hollow's dark, and they leave Zebra's gold on an empty square.
- **M1:** a free leave keeps a rolled Dice Block whenever its use hasn't reached the server.

Each fix is local, so this needs no redesign. The minors can follow.

Independent review, full lane (odds, a stored item, server-decided rolls). I read the diff, the decision note, the briefs, the area
pages and the PR body. The branch merges cleanly with main d80a2b7b (`git merge-tree`).

## What I ran

- `npm run typecheck` (every package and e2e): clean.
- The PR's unit tests: core `tower-dice` (9) and `tower-shop` (10); server `tower-dice` (5), `tower-shop` (14) and `account-data` (20);
  chess `tower-dice` (10) and `several-bosses` (49). That's 117 tests, and all pass.
- Scratch tests of my own in the PR's worktree, deleted afterwards (nothing pushed to the branch). Each one rolls through `runBattle`
  with the PR's own `floor()` helper and the kit's checks on every position:
  1. Every tower boss (19) × 7 forces × 2 seeds, powers off as in the PR: 266 rolls, all landed, **no failures**.
  2. The same with the admins' trigger from turn 2 (his ult fires) and 9 forces: 351 rolls, **1 failure (B1)**.
  3. Every tower boss with his passive on (`test: passive`, trigger from 12) × 12 forces × 2: 480 rolls, 1 failure. That failure is
     pre-existing and not the dice's (see the end).
  4. 6 floors of three (`kitThrees`, `sideBattle`) × 7 forces × 2: 84 rolls, **1 failure (M2b)**.
  5. Smudgy with Camouflage on, rolled while the rook hides: **26 of 50** rolls caught or moved the hidden rook (M2a).
  6. Hollow with his dark on, rolled while squares are dark: **4 of 60** rolls caught or changed a piece under the dark (M2c).
  7. Server: a rolled Dice Block whose use never arrived, then the leave (M1).
- The key-size sheets on this branch (`notes/assets/dice-block/`: menu, reel, after), checked by eye.
- No e2e and no sims (CI runs the e2e).

## Blocker

**B1. A piece face lands while the Mammoth Slam has your pieces in the air, and when they land the engine refuses the position.**
`packages/chess/src/tower-dice.ts:152-167` (`pieceCandidates`) and `:109-122` (`editOk`) read only the board. `stockfishRefuses` counts
the pawns and promotions standing there and never the crowd's pieces in `powers.airborne`.
- Failing case (scratch run 2): Alfil, seed 7, crowd White, the admins' trigger from turn 2, `?dice=pawn` rolled at your 11th move.
  1. The Slam lifts your f4 and g2 pawns and your c1 bishop (the base at ply 16).
  2. The dice pawn lands on d4 (the base at ply 21). That leaves 7 pawns on the board and 2 in the air.
  3. They come down at ply 23: `1r1k1b1r/b2p1R2/b3p3/1p3n2/1PpP1P1P/2P1P3/P2PN1P1/RNB1KB2 w Q - 0 13`. That's nine white pawns, and the
     kit stops: "a position Stockfish refuses: White has more than 8 pawns".
- The knight, bishop, rook and queen faces break the same way. It happens when the piece makes a third knight, bishop or rook (or a
  second queen) and you still have all 8 pawns, counting those in the air.
- This compromises the game (priority 1): every engine, the judge and the boss's move all read that position. It needs Alfil on the
  floor (alone or in a floor of several), his Slam up (its pieces stay up for `slamTurns` crowd turns), and a piece face. You choose
  when to roll, and a player down three pieces is likely to roll then.
- **The same gap is pre-existing for the piece items** (`tower-items.ts`, the same guard). The Extra Pawn lands when the board shows
  fewer than 8 pawns, which it does while two are up.
- **Fix (one place for both):** count every side boss's `powers.airborne` in the piece guard's engine check, by putting them back
  before `stockfishRefuses` or by adding them to the counts. Or don't land a piece face while any of your pieces are in the air; the
  face then can't land and the rest re-weight. Tusks is safe: it removes two pawns and adds one bishop.

## Major

**M1. A free leave keeps a rolled Dice Block when its use hasn't reached the server.** `packages/server/src/tower.ts:723` uses the
item only on a counted leave (`!free && body.used === true`). On a free leave, `:738` skips the give-back for a Dice Block but never
uses one that wasn't used yet.
- Failing case (scratch run 7): carry a Dice Block, start a floor and roll on turn 1. The device's `POST /api/tower/item/use` doesn't
  arrive: you're offline, or its retries come 5 s apart and stop at a reload, or someone blocks it.
- Leave the match. `settleKept` sends `stop {moves: 1, used: true}`, which answers `"free"`, and `used` is ignored.
- After that the account still holds `dice-block:1`, the late use gets a 409, and the next floor carries the Dice Block with a new
  seed, so it rolls again.
- That breaks call 3 of the decision note ("a rolled Dice Block is never given back"). The PR's server test and the e2e both make the
  use arrive first, so neither covers this.
- **Fix:** at `:723`, also use it on a free leave when `fight.item === DICE_ITEM && body.used === true`, before `take`. Add this case
  to `server/test/tower-dice.test.ts`.

**M2. The boss moves' targets ignore what other bosses' powers hide or track.** `holdable` (`tower-dice.ts:271-287`), `dragEdits`
(`:219-237`) and `gnawEdits` (`:188-196`) pick from the true board, and `rollPiece` (`components/DiceBlock.tsx:70-80`) names the piece
from `done.pieces`.
- **(a) Smudgy's Camouflage is revealed and broken** (scratch run 5: 26 of 50 rolls made while the rook hid caught it).
  - Freeze, Rapid Fire, Super Freeze and Moonbeam Flurry all catch the hidden rook ("br"), since it ranks among his most valuable
    pieces. With Freeze, the reel says "His rook is frozen for his next two moves." while your board shows a pawn there. The ice is
    drawn on that "pawn" too: `diceHeldSquares` reads the true board, and the app masks the rook only as it draws (`app/src/camo.ts`).
  - The shield then refuses your capture of that "pawn".
  - Lasso Drag moves the hidden rook diagonally. Seed 2: `{"from":"d7","square":"e6"}`, and `camo.square` stays on the now-empty d7.
- **(b) Floors of several: a drag leaves Zebra's gold on an empty square** (scratch run 4: gingerbread + dash + zebra, seed 64873,
  `?dice=drag` at your 6th move).
  - After the towerDice step the kit reports "zebra's gold piece on c7: an empty square stands there" at
    `r2k1bnr/pp1bpppp/3q4/2p5/7P/P3P3/1PP2PP1/RNB1KBNR w KQ - 0 7`. His gold queen was dragged c7 to d6.
  - The runner's `followBoard` (`runner.ts:2691`) runs after the crowd's move and after his turn, never after this step, and not at all
    with one boss.
  - The same goes for Alfil's elephants (a drag) and Sawyer's split halves (Gnaw can eat one). Alfil's own fusion checks both pawns
    (`fusedGrid`), so his Tusks pawns are safe.
- **(c) Hollow's dark is revealed** (scratch run 6: 4 of 60 rolls made while squares were dark). Moonbeam caught his pawn under the dark
  on c5 ("Moonlight holds his pawn"), Gnaw ate his pawn under the dark on b6, and a Flurry caught pieces under the dark on c6 and a6.
  This breaks Eric's standing rule for Hollow ("what's in them is hidden", `docs/rules/eric.md`, Hollow).
- **Fix:** leave out of the holds' and the edits' candidates every piece or square of his that a boss hides or tracks right now. That
  means Smudgy's `camo.square`, the runner's `darkSquares()`, and the kit's `sideTracked` list (split halves, Tusks pawns, elephants,
  gold). Add it as a second set on `ItemEnv` beside `marked`, then call `followBoard` after the dice step on a floor of several.
- **And the PR's test (the cause these got through):** roll the runner test over `towerBosses()` with each boss's passive on and his
  trigger live, as kit battle 1 does. Two forces per boss takes well under a minute here, and the full sweeps (runs 2 and 3) took
  about 3 minutes each.

## Minor

**m1. A hold catches a piece of the same kind that arrives on its square.** `diceMarks` (`tower-dice.ts:349-365`) checks only the code
on each caught square.
- Case: you roll Freeze (2 moves) on his knight on e5. On that same turn you take it, which you can because the shield starts only
  after his first held move (`crowdMoves > r.at`). He retakes with his other knight onto e5.
- That knight is then held for his next move and shielded from your captures on your next turn, though the roll never caught it.
- Ginger's own freeze lets go for good once its piece is gone (`bosses/ginger.ts:322-324`).
- Fix: keep the roll's ply in `done` and drop a caught square once any move since then has landed on it (`board.history`).

**m2. A party's dice seed comes from the floor's number** (`server/src/tower.ts:1085`, `party-${floor}`). A party floor left free
before the party's 2nd move is dealt again with the same number. A new Dice Block rolled on the same turn of the same opening position
then comes up as the one seen on the first try, so a member learns which turn gives which face. Fix: key it by the floor's own fight id
or by a seed drawn at prepare.

**m3. The words give fixed counts that can be wrong.** `MOVE_LINE` (`DiceBlock.tsx:43,45`: "Three of his pieces are dizzy…", "Five
of his pieces can't move…") and `MOVE_DOCK` (`:60,62`) always say three and five. `holdCandidates` (`tower-dice.ts:316-318`) takes up
to 3 or 5. With his rook and two pawns left, the Flurry holds 3 and says five. Fix: use `done.squares.length`.

**m4. Roll can be live when nothing can land.** `diceRow` (`DiceBlock.tsx:436-443`) has no "nothing" state, and the runner's
`diceRollable` is never called by the app, so the tap does nothing and says nothing. In practice this is nearly impossible: any piece of
his with a move lets Moonbeam land.

## Nits

- `COLOUR` in a new file (`DiceBlock.tsx:34`). CLAUDE.md says new names use US spelling.
- `dice` isn't in `SOLO_TEST_SWITCHES` (`app/src/xp.ts:147`), so an admin's forced roll isn't marked a test game, while `?item` is.
- `towerShopMoves` (`server/src/tower-shop.ts:373`) doesn't carry `hinted_run` over a guest's sign-in, so the seal may say his hint once
  more in that run.

## Checked and fine

- **Odds:**
  - The face weights are 45/33/7/7/5/3, the tiers 55/30/12/3, and each tier's moves are equally likely. That matches the settings, the
    brief and the decision note's tables.
  - `weighted` is right, and a face or tier that can't land is filtered before the draw, so the rest re-weight.
  - Each draw uses its own three random numbers. `diceOdds` matches `diceDraw`.
  - The boss face draws only with a move that can land.
- **Who decides:**
  - A party's seed is the server's. `itemsOf` strips `seed`, so a device never sees it, and the room draws the roll.
  - `rollDice` in the lobby (`lobby.ts:3511`) checks the phase, the round key, an alive player, their own clock, the strike and stall
    windows, and their own account's Dice Block. Each Dice Block is rolled once a floor, never in check, and only on the crowd's turn.
  - The host can't forge a landing: `land` takes only the room's own candidates (`tower-dice.ts:512`), and `answerDice` checks its
    input.
  - Solo's seed is on the device by design (a solo floor is the device's word, as its result is). `diceMatches` re-draws from the
    device's own `can`, which the decision note says.
- **Re-dealing the turn:**
  - The old lock timer is replaced, because the room has one timer slot and `requestStep` sets the phase to "boss".
  - `deal()` clears the King's calls, so no charge is lost.
  - A second strike in the same turn stays refused (`staggerNext`).
  - Hollow's wrong tries are keyed by `state.round`, so a roll doesn't clear them.
  - Solo keeps the roll before the cube shows (`keep` in `set`) and sends the use at the tap. A reload lands the roll and never rolls
    again.
  - The clock and the bots' progress start afresh, and that is the design.
- **The board:**
  - `editedFen` rewrites castling rights and the en passant square (`keptEnPassant`). That covers a hop onto the en passant square and a
    Gnaw of the pawn that just made a double step.
  - `stockfishRefuses` checks the counts and the side not to move. `editOk` checks you aren't in check, have a move, the game goes on,
    nothing more of yours hangs, and no new mate in one exists.
  - Leapfrog never lands on the last rank. Nothing lands on a boss's marked square.
  - Scratch run 1 found no failures in 266 rolls.
- **Holds:**
  - A hold binds his moves after your moves `at+1` to `at+moves`, and the shield covers your turns after them. Held pawns can be taken,
    as the boss's own rule allows him with yours.
  - The hold lifts when it would leave no move (`withDice`), so it can't stalemate or trap him.
  - A held rook can't castle (`movePaths`).
  - Fair play's power turn covers the roll's turn and every turn a shield binds you (`diceTurn`).
- **Stored data:**
  - `tower_shop.hinted_run` is a nullable TEXT column. It's added after `TOWER_SHOP_SCHEMA` creates the table (`accounts.ts:259` before
    `:406`), so existing rows are safe.
  - `sealHint`'s upsert inserts `roll 0`, which reads the same as no row (`at` is never read). It says the hint once a run and again in
    a new run.
  - Deleting the account deletes the row (`towerShopDeletes`).
  - The export (`towerShopDownload`) leaves the flag out, as it leaves out `at`: both are the game's bookkeeping. The `account-data`
    pin is updated.
- **The app:**
  - The menu's states each say why ("Used on this floor.", "Not while you're in check."). It opens with no charges when you carry a Dice
    Block, and `canCall` doesn't depend on charges.
  - The sheets at the menu, the reel and after are whole at every key size, and the dock's words stay within 25 characters.
  - The frame numbers are plausible: p95 16.8 ms on a phone slowed 4x. The tap's long task (about 200 ms slowed) is `diceCan`'s pure
    work. Eric's iPhone check stays open.
- The area pages (`battle-tower.md`, `god-king.md`), the decision note and the Handbook line are updated. No guard test of
  `docs/rules/eric.md` changed.

## Pre-existing, seen in my sweep, not the dice's

- Alfil's Mammoth Slam can lift a pawn of yours that is giving check, and that gives him a promotion on his very next move.
- Scratch run 3: Alfil, seed 9, Tusks on, the kit's "a power gave him a promotion for his very next move: a2a1 a2b1" at
  `1rb2b1r/2p1kp1Q/8/1pR4n/1P5P/P7/p7/1RB1K3 b - - 0 26`. Your d6 pawn checked his king on e7, and the Slam lifted it.
- The dice queen had landed 16 plies before and played no part.
- For the god-king lane: `slamFrom` has no promotion guard (`bosses/alfil.ts`).
