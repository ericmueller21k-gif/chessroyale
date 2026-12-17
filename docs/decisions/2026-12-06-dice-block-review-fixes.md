# The Dice Block's review fixes (Dec 6)

The independent review of #1305 (verdict: merge after fixes) found three things to fix before merging and four smaller ones. All were
found by rolling against bosses whose powers were live; the PR's runner tests rolled with every power off. Each fix is below, with the
calls made along the way.

## What changed

- **B1, pieces in the air.** A roll or a piece item never puts a piece down that would make a ninth pawn, or more pieces than promotions
  could make, once Alfil's Slam's lifted pieces come down. `stockfishRefuses` takes an optional `aloft` list and counts it, and both the
  dice faces and the piece items read it from one place: `ItemMarks.aloft`, which comes from the runner's `ItemEnv.aloft` (every side
  boss's `powers.airborne`).
- **M2, hidden and tracked pieces.** `ItemEnv.hidden` sits beside `marked`. It holds Hollow's dark (the runner's `darkSquares()`) and
  every square in `trackedPieces`: Smudgy's hidden rook, split halves, Tusks pawns, elephants and gold. That list moved out of the kit
  (`sideTracked`) into `bosses/index.ts`, so the kit and the game read one list. No hold catches a piece on one of those squares, and no
  edit moves, eats, hops over or fuses one. Nothing lands on one, from a roll or a piece item. The runner follows the board after the dice
  step on a floor of several.
- **M1.** On a free leave that says `used`, a Dice Block is used, before the leave's write.
- **m1.** A hold keeps the board's ply it landed at (`done.ply`). A caught square lets go once any move since then has left it or landed on
  it.
- **m2.** A party's dice seed is the run's seed, plus a draw made at each START, plus the holder.
- **m3.** The words for Rapid Fire, the Flurry and Super Freeze give the count the hold caught. A single piece is named instead.
- **m4.** The view marks a Dice Block that hasn't been rolled when nothing on it can land on your turn (`nothing`). The menu greys Roll
  with "Dice Block. Nothing can land now."
- **Nits.** `COLOUR` is now `COLOR`. `dice` is in `SOLO_TEST_SWITCHES`. `towerShopMoves` carries `hinted_run`.
- **The Stranger's line.** The shrug line "Is that all?" was his, word for word, and a voice's sound is keyed by a line's words. It's now
  "That's all you've got?". No other dice line matches anyone else's.

## Calls made

1. **The piece items share the guard.** The review found the same gap in the piece items. With one shared guard they count the pieces in
   the air and stay off hidden squares too. A piece dropped onto Hollow's dark would show that the square was empty.
2. **m2 takes a draw at prepare, not the fight id.** The party's floor id is made after prepare, in the party's room (`squads-do.ts`).
   Drawing at prepare is one line in one place, and it meets the review's point: a floor dealt again rolls afresh.
3. **m1 lets go when a move leaves the square, too.** Ginger's freeze lets go for good once its piece is gone. A caught piece that
   moves off its square (a hold lifts when he has no other move) is gone from the hold even if something comes back.
4. **The ice never shows on a hidden square.** Candidates already leave hidden pieces out. If a held piece later goes under the dark or a
   hidden rook's square, the screens skip it (`diceHeldSquares`' `hidden`), though the hold still binds. The dark covers the piece and
   its ice anyway, since the dark is drawn over the board.
5. **m4 is in the view, worked out once a view.** A party member's device has no runner. The runner's `bossView` asks `diceRollable`
   only on your turn and only for a Dice Block that hasn't been rolled. `diceAny` gives the same answer as `diceCan` but stops at the
   first move or face that can land, holds first, so it costs about one look at his moves.
6. **The Moonbeam dock line was 27 characters** with a knight or bishop ("Moonlight holds his knight."), over the dock's 25. It's now
   "His knight is moonlit." The new app test checks every dock line at 1 to 5 pieces.
7. **B1's test rolls at the first turn your pieces are in the air while you have 8 pawns counting them.** On this branch, merged with
   main, the review's game (Alfil, seed 7, the trigger from turn 2) takes another path and reaches that state at move 1, not at your
   11th. The case is the same: before the fix it failed with "White has more than 8 pawns".
8. **The sweep** (the test that let these through) rolls against every tower boss alone, two battles each, both with his passive on. One
   forces a boss move, with kit battle 1's trigger from turn 12. The other forces the pawn, the face rolled most, with the trigger from turn
   2. It adds six floors of three. Each battle rolls at the first turn something is in the air, hidden or tracked, and runs the kit's
   checks on every position. With the hidden and in-the-air sets switched off it fails three ways (B1 once, M2 twice). It takes about 14 s.

Not in this job: Alfil's Slam can lift a pawn that's giving check and hand him a promotion (`slamFrom` has no promotion guard). It isn't
the dice's problem, and the director files it.
