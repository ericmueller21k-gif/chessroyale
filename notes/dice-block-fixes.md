# Dice Block (#1305): review fixes

All of the review's findings are fixed on `claude/dice-block`. Main is merged in (merge commit 2e7726d4, no rebase). Calls and reasons:
`docs/decisions/2026-12-06-dice-block-review-fixes.md`.

## What changed, item by item

0. **CI's red unit (stranger.test.ts:90).** The shrug line "Is that all?" was the Stranger's, word for word. It's now "That's all you've
   got?" (`dice-lines.ts`). Checked: none of the 31 dice lines (with every piece word filled in) is quoted anywhere else in app, chess,
   core or server `src`, and none repeats within the file.
1. **B1, the piece guard and pieces in the air.** `stockfishRefuses(fen, aloft)` counts pieces in the air with the pieces on the board.
   One `ItemMarks` (marked, hidden, aloft) comes from the runner's `ItemEnv` (`aloft`: every side boss's `powers.airborne`). Both the dice
   faces and edits (`pieceCandidates`/`editOk`/`editCandidates`) and the piece items (`itemCandidates`) read it. The review's case (Alfil,
   seed 7, crowd White, the trigger from turn 2, `?dice=pawn`) on this branch reaches "pieces in the air, 8 pawns counting them" at move 1,
   not your 11th: main moved the game. The test rolls at that first turn. Before the fix it failed with "a position Stockfish refuses:
   White has more than 8 pawns" (seeds 1 and 2 too); after, it passes. A unit test covers the ninth pawn, the third knight and the Extra
   Pawn.
2. **M1** (`server/src/tower.ts` stopTower). On a free leave whose stop says `used`, a Dice Block is used before `take`. A piece item left
   free is still given back. Server tests: the M1 case (fails before the fix: `dice-block:1` still held), and a piece item still given
   back.
3. **M2.** `ItemEnv.hidden` sits beside `marked`: the runner's `darkSquares()` and `trackedPieces` (the kit's `sideTracked` list, moved to
   `bosses/index.ts`; the kit's `sideTracked` now calls it). The holds (`holdable`), Gnaw, the drag (piece and square), Leapfrog (all three
   squares) and Tusks (your pawns) leave them out. Nothing lands on them, from the dice or the piece items. The runner calls `followBoard`
   after the dice step on a floor of several (`stepDone`). The screens' ice also skips a square a boss hides now (`diceHeldSquares`'
   `hidden`; `DiceBlock.tsx` `hiddenOf`: dark squares and the camo square of every boss on the side).
4. **The test that let these through** (chess `tower-dice.test.ts`, "the Dice Block against every tower boss with his powers live").
   Every tower boss alone gets two battles, both with his passive on. One forces a boss move with kit battle 1's trigger from turn 12; the
   other forces the pawn with the trigger from turn 2. Six floors of three (`kitThrees`, `sideBattle`) get one boss move and one piece face
   each. Each battle rolls at the first turn something is in the air, hidden or tracked (else turn 13). The kit's checks run on every
   position, and no roll may touch a hidden or tracked square. 52 battles, about 14 s. Switching the runner's `hidden` and `aloft` off
   makes it fail three ways: Alfil seed 195's ninth pawn (B1), a Flurry on Alfil's tracked a7, and one on Don Dough's gold in
   zebra + birdie + stranger (M2). The PR's existing tests are kept.
5. **Minors.**
   - m1: a hold keeps `done.ply` (the board's ply as it landed). `diceMarks`, `diceHeldSquares` and `diceTurn` take the board's history,
     and a caught square lets go once any move since then has left it or landed on it (call 3: leaving counts too, as Ginger's freeze).
   - m2: a party's dice seed is `diceSeed(run seed, "party-<floor>-<a draw made at prepare>", holder)` (call 2: the fight id is made after
     prepare, in squads-do).
   - m3: Rapid Fire, the Flurry and Super Freeze say the count caught (`done.squares.length`; one piece by name). Moonbeam's dock line
     was 27 characters with a knight or bishop ("Moonlight holds his knight."); it's "His knight is moonlit." now.
   - m4: the runner's view sets `nothing` on a Dice Block that hasn't been rolled when nothing can land on your turn
     (`diceRollable` → `diceAny`, the same answer as `diceCan` but stopping at the first that can). The menu greys Roll: "Dice Block.
     Nothing can land now." It works solo and in a party (a party device has no runner, so it comes with the view).
6. **Nits.** `COLOUR` → `COLOR` (DiceBlock.tsx). `dice` is in `SOLO_TEST_SWITCHES`. `towerShopMoves` carries `hinted_run` (an account
   with a counter keeps its own, or takes the guest's where it has none; the test fails before the fix).

Also: the decision note, `docs/areas/battle-tower.md` (the Dice Block and the piece items), and a lesson
(`docs/history/lessons.md`, `.claude/LESSONS.md`: test a change outside a move against every boss with his powers live).

## Tests run

- `npm run typecheck`: clean.
- `npx vitest run` on app `dice-words` (new) and `stranger`; chess `tower-dice`, `tower-items`, `boss-kit`, `several-bosses` and
  `boss-kit-side`; core `tower-dice` and `tower-shop`; server `account-data`, `tower-dice` and `tower-shop`: 12 files, 416 tests, all
  passed (129 s).
- e2e: `e2e/battle-tower.spec.ts` "the Dice Block (Dec 6)" (its own phone-only tag; no screen markup changed, only words and the view's
  data): passed (2.4 min). Its `@perf` roll on a slowed phone: passed, 550 frames, p95 16.8 ms, 2% dropped, longest 200 ms (the review's
  numbers). Run with this container's Chromium (build 1243) through `e2e/browser-nice.sh` from an untracked local config, because the
  repo's Playwright wants headless shell 1194; nothing in the repo changed for it. The server's "roll doesn't match its seed" warning in
  that run comes from the forced test switch (`?dice=freeze`), which the server's check doesn't know about. It's the PR's own behavior.

## Checks changed (old → new)

None guards a rule in `docs/rules/eric.md`.
- chess `tower-dice.test.ts`: the candidate calls take `ItemMarks` (`{ ...NO_MARKS, marked }`, or the default) instead of a bare `Set`;
  the checks are the same. "through the runner: a frozen piece…" reads `diceHeldSquares` with the board's history (old: none), so it
  checks the holds the game applies.
- chess `tower-items.test.ts`: `new Set()` → `NO_MARKS`, `marked` → `{ ...NO_MARKS, marked }`; the same checks.
- chess `boss-kit-lib.ts`: `sideTracked` → `trackedPieces` (the same five lists, now the game's own).
- server `tower-dice.test.ts`, the party test: old "the seed is `diceSeed(run seed, "party-<floor>", holder)`" → new "a number, and a
  second prepare of the same floor gives a different seed" (m2).
- New: chess B1 (runner case and unit), M2 (unit), the sweep, m1, m4; server M1, a piece item left free still given back, the hint's
  mark over a guest's sign-in; app `dice-words.test.ts` (the words at 1 to 5 pieces, every dock line within 25 characters, the menu's
  greyed row).

## Not in this job

The pre-existing Alfil Slam promotion (`slamFrom` has no promotion guard; it showed in the review's sweep and in mine at Alfil seed 9).
The director files it.
