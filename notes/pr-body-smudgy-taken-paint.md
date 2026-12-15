# Smudgy's rook-taken drip and paint on a busy page; board effects' late cues

**Lane:** boss lane (shared `BoardEffects`, Smudgy's think hold). Branch `claude/smudgy-taken-paint`, #1432 merged in. No new text.

**Why it was skipped (4 busy loops):** a 250 to 550 ms stall as the screen changed jumped past the drip's 70 ms cue frame and most of its
470 ms, so `BoardEffects` (which played only frames it drew) never sounded it, and the paint was first drawn on its last, empty frame.
His think never waited for the moment: solo's 1200 ms think floor, counted from your move, happened to cover it; online had no floor.

**What changed:**
- `BoardEffects` (`boardFrames`, pure) plays passed-over cues late with the same `framesSince` as sprites: every boss's board effects.
- `framesSince` (sprites and board effects): a passed-over cue begun more than `LATE_CUE_MS` (1 s) ago never plays, so a tab back
  from the background doesn't play the run's leftover cues in one burst (review M2). `spriteFrameAt` now returns its run's `start`.
- `BoardItem.whole` (ms): first drawn up to that late, the item plays whole from its first drawing. Only Smudgy's rook-taken drip,
  with `lateMs` 630 (review M1). Of the two fixes I took both halves: the cap alone (about 330 ms in a 1200 ms hold) would miss the
  541 ms worst case measured under load, so the moment and his hold are now 1500 ms (as long as his reveal) and the cap is what
  that hold leaves: 1500 − 150 (drip at) − 470 (drip) − 250 (the moment starts after his think: 94 to 142 ms measured, plus margin).
- His think waits for the moment (`turnHoldMs`, `smudgyTurnMs`), solo and online. **Player-visible:** after you take his hidden rook,
  his reply comes 1500 ms after his thinking starts (was: solo 1200 ms from your move; online as soon as the host answered).
- A no-change frame on the board (looping fire, Hollow's dark squares) now builds no map, cue list or keys and draws nothing; the two
  run maps are reused (review L1). Left per item and frame: `spriteFrameAt`'s small result and the run key string. Removing those
  needs a second, non-allocating copy of `spriteFrameAt` (shared by every sprite): more code to keep in step for little gain, so no.
- Test hook: the board effects canvas carries `data-shown` (`d5=paintDrip:drip:2;`).

**Changed checks (old → new):**
- smudgy.spec "hidden rook taken": new: the paint drawn on d5 (drip frame 0 to 5), excused only by the drip-sound check's ≥1050 ms stall.
- smudgy-wired.test "the rook taken": drip inside the moment, total ≤ 1200 → the drip, up to `lateMs` late, ends 250 ms before the
  hold; `lateMs` ≤ `LATE_CUE_MS`; the hold is the moment's length.
- smudgy.test (chess) "every moment's length in POWER_FX": rookTaken ≤ 1200 → `smudgyTurnMs` with a rook taken equals it.
- boss-kit.test "the one sum for his turn's hold": both sums add `smudgyTurnMs`; "the eleven terms" → "the terms".
- sprite-cues.test: framesSince calls pass `now`; new "a board effect's cue sounds survive a skipped frame" (4 cases) and "no frame
  for seconds" (sprites, board effects: none due; a no-change frame returns nothing).
No check guarding a rule in docs/rules/eric.md was changed.

**Tests:** CI green on e0ece2ae (check, unit, e2e 8/8 shards). Typecheck clean; sprite-cues, smudgy-wired, smudgy, boss-kit 123/123.
smudgy "hidden rook taken" under 4 busy loops (in their own scheduler group at the browser's +10): 3 of 5 passed every check (drip heard,
paint on d5); 2 timed out earlier, waiting 30 s for his engine's setup moves (before the rook is taken). Unloaded: 1 of 1.
Decision: docs/decisions/2026-12-15-board-effect-cues.md. Area page: bosses.md, "Its cues on a slow tick".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsmiGXhwGuQTMhxPrx
