# Delta review: Dice Block review fixes (#1305, claude/dice-block 8a995b89)

**Verdict: MERGE.** Every finding from the first review is fixed at its cause: B1, M1, M2a-c, m1-m4, the nits and the Stranger line. Each
test I reverted fails without its fix, with one gap: no test guards Hollow's dark (minor 1 below). It can be a follow-up because the code
is right, as a scratch run shows. Nothing the fixes touch broke.

This is a delta review at effort high. I read the commits after ea9bea42, without main's merge (`git diff 17353582..origin/claude/dice-block`:
the merge is 17353582, not 2e7726d4 as the brief says). I worked in a scratch worktree and pushed nothing to the branch.

## What I ran

- `npm run typecheck`: clean.
- chess `tower-dice` (16) and `tower-items`, server `tower-dice` (8) and `tower-shop` (14), app `dice-words` and `stranger`. All 70 pass.
- **Mutation checks.** I reverted each fix in turn and ran the tests:
  - The runner's `aloft` set to `[]`: the B1 runner case fails ("White has more than 8 pawns"), and so does the sweep (Alfil seed 195).
  - The runner's `hidden` set empty: the sweep fails (Alfil seed 95, a Flurry on the tracked a7).
  - Only the hidden rook left out: the sweep fails (birdie + smudgy + hopper, a Freeze on f5).
  - **Only `r.darkSquares()` left out: everything stays green** (minor 1).
  - M1's condition reverted: the M1 server test fails.
  - m2's seed back to `party-<floor>`: the party test fails.
  - `towerShopMoves` back to `DO NOTHING`: the hint's test fails.
- **The sweep, instrumented** (a scratch copy that logs each battle):
  - It is deterministic: two runs gave the same 52 rows.
  - All 52 battles roll and land, with no kit failures.
  - Pieces in the air come up at the roll in alfil (pawn) and sawyer+alfil+pig. The pawn face is left out there, and a boss move lands
    instead.
  - Hollow's dark covers one square at the roll in hollow ×2 and hopper+grex+hollow ×2.
  - Smudgy's hidden rook is tracked at the roll in smudgy ×2 and birdie+smudgy+hopper ×2. Split halves, elephants, Tusks pawns and gold
    are each tracked at the roll in at least one battle.
- **A scratch Hollow run:** 6 seeds × 10 forces, rolled at the first turn the dark covers a piece of his. On the branch, 0 of 60 rolls
  touched a piece under the dark. With `r.darkSquares()` taken out of `hidden`, 18 of 60 did (Moonbeam, Super Freeze, Flurry and Rapid
  Fire on c5, h5, b6 and c6).
- **A scratch Grex run:** 32 battles with Tusks and Leapfrog forced while a pawn of yours is charred. 4 rolls hit a charred pawn, with no
  kit failures, and the mark was gone by the next turn.
- I deleted every scratch file and the worktree.

## Minor

**1. Nothing guards Hollow's dark in the runner's `hidden`.** The line is `packages/chess/src/runner.ts:339` (`...r.darkSquares()`).
- Remove it and all 16 `tower-dice` tests still pass. In the sweep, Hollow's dark covers one square at the roll, and no hold happens to
  reach it.
- The pure M2 test checks the filter, given a set. Nothing checks that the dark reaches that set.
- This is the one part of M2 tied to Eric's standing rule for Hollow ("what's in them is hidden").
- Failing case if the line goes: Hollow alone (kit battle 1, `test: dark`), seed 1474, `?dice=moonbeam`, rolled at the first turn the
  dark covers a piece of his. Moonbeam catches his piece on c5.
- Fix (a follow-up is fine): add a Hollow case to the sweep. It should roll a hold at the first turn the dark covers a piece of his, over
  a few seeds, and expect no touched square in `darkSquares()`. About 2 s.

## Nits

- **A wall-clock check in a unit test:** `packages/chess/test/tower-dice.test.ts:433`, `expect(Date.now() - t0).toBeLessThan(150_000)`.
  The sweep takes 14 to 17 s here, so the margin is about 9x. Still, a busy runner can turn it red with no bug behind it. The 300 s test
  timeout already bounds the sweep.
- **Holds skip Smudgy's disguised rook** (`holdable`, through `hidden`). A Super Freeze or Flurry can ice the "pawns" around it and leave
  it bare. That's a weak tell: a pawn with no move is left bare too. It's optional, and the director can decide whether to keep it.
- **Single-boss floors still don't follow the board after a roll** (`followBoard` returns at once with one boss). Tusks or Leapfrog on a
  pawn Grex has charred leave its mark on the old square until the next turn begins (`marksStanding`). My Grex run found no failures,
  and I didn't check what happens during that one crowd move. Birdie's warning is safe: the train checks the square when it rides.

## Checked and fine

- **B1:**
  - `stockfishRefuses(fen, aloft)` adds the pieces in the air to the counts before both the pawn and the promotion checks.
  - `aloft` maps `powers.airborne` (role letters) to the crowd's case.
  - A floor of several doesn't count them twice: the sweep shows 3 in the air for Alfil alone and 3 in sawyer+alfil+pig.
  - The piece items read the same guard (`itemCandidates`).
  - Tusks for you can't break the counts (two pawns out, one bishop in), and its guard counts the pieces in the air too.
- **M2:**
  - `trackedPieces` is the kit's list word for word, and the kit now calls it.
  - Every candidate path leaves `hidden` alone: holds, Gnaw, the drag (piece and square), Leapfrog (all three squares), Tusks and the
    piece faces.
  - Piece items no longer land on a dark square. That's right, because a landing there would show the square was empty.
  - Both memo keys (`dueDice`, `dueItem`) now include `hidden` and `aloft`.
- **`followBoard` after the dice step:** with one boss it does nothing. On a floor of several, every boss's `followBoard` only lets go of a
  piece no longer standing (alfil, birdie, grex, sawyer, smudgy, zebra), the same call that already follows each move. It's safe.
- **m1:**
  - History is in UCI, and `playOnBoard` appends each move. Board edits keep the history and add a base.
  - `done.ply` is stamped at landing.
  - Every caller passes the board's history: `withDice`, `diceTurn` in the judge, and the app's `diceDecor` (`NetBoard.history` is every
    move).
  - An en passant capture leaves no trace on the captured square, but the piece check catches it.
- **M1:**
  - `useTowerItem` is idempotent by the floor's op id, so a use that already arrived isn't spent twice.
  - The app sends `used` from the moment of the roll (`keep`: `i.roll`).
  - A piece item left free is still given back, and its test is kept.
- **m2:**
  - The draw at prepare never reaches the plan check: `planOf` carries no settings, so `makeTowerFloor`'s "changed" test is unaffected.
  - Both START paths call `preparePartyFloor` once each.
- **m4:**
  - `nothing` is set only in the view. `bossView`'s memo keys every input that `diceRollable` reads (the boss, the board and
    `towerItems`), so it can't go stale. Its cost is one look at his moves per view that changes.
  - `diceAny` matches `diceCan` (the PR's test), and the menu checks it after "used", the turn and check.
- **m3, the nits and the Stranger:**
  - The words use `done.squares.length`, and every dock line stays within 25 characters (the PR's app test).
  - `COLOR` is renamed, and `dice` is in `SOLO_TEST_SWITCHES`.
  - The `hinted_run` upsert keeps its `WHERE`, so SQLite reads its `ON CONFLICT` correctly.
  - The Stranger test passes.
- No guard test of `docs/rules/eric.md` changed.
