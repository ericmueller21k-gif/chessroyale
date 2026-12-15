# Smudgy's rook-taken drip and paint on a busy page; board effects' late cues

**Lane:** boss lane (a shared component, `BoardEffects`, and Smudgy's think hold in his rules). Branch `claude/smudgy-taken-paint`,
on main with #1432 (`claude/boss-beat-clocks`) merged in. No new text.

**Why it was skipped (measured under 4 busy loops):** the moment's clock started on time (at most one frame, 94 to 142 ms, before its
first frame). The page then stalled 250 to 550 ms as the screen changed:
- `BoardEffects` played a cue only if it drew that exact frame, so the drip's 70 ms cue frame was passed over and never sounded. Sprites
  (`framesSince`, Oct) and figures (`skippedFrames`, Dec 2) already caught up on these cues; board effects never did.
- The 470 ms drip was first drawn 541 ms in, on its last, empty frame, so no paint showed.
- His think never waited for the moment (no `turnHoldMs`). Only the 1200 ms floor covered it, counted from your move, so on a stalled
  page his move could end the moment before the drip was drawn (the one cold-start failure in 10 before this fix).

**What changed:**
- `BoardEffects` (`boardFrames`, now a pure function) plays the cues of passed-over frames late (up to `LATE_CUE_MS`), with the same
  `framesSince`. Every boss's board effects with a sound benefit: Grex's fire, the God King's ice, the pie, Hollow's dark squares, Big
  Boy's blocks, Smudgy's paint and others.
- `BoardItem.whole`: first drawn late, the item plays whole from that drawing. Only Smudgy's rook-taken drip uses it, because it runs on
  this device's own clock and nothing waits on it. His splash stays on its clock, since the swap under it must stay hidden.
- Smudgy's `turnHoldMs` (`smudgyTurnMs`): his think waits for the rook-taken moment, solo and online, as every other boss's moment
  during his think already does. Player-visible: after you take his hidden rook, his reply waits for the drip to finish.
- A test hook: the board effects canvas carries `data-shown` (`d5=paintDrip:drip:2;`).

**Changed checks (old → new):**
- smudgy.spec "hidden rook taken": new check that the paint is drawn on d5 (a drip frame 0 to 5 in `data-shown`), excused only by the
  same ≥1050 ms stall as the drip-sound check. The drip-sound check itself is unchanged.
- boss-kit.test "the one sum for his turn's hold": both hand-written sums add `smudgyTurnMs`. Title "the eleven terms" → "the terms".
- sprite-cues.test: new "a board effect's cue sounds survive a skipped frame" (3 cases).
No check guarding a rule in docs/rules/eric.md was changed.

**Tests:** smudgy "hidden rook taken" under 4 busy loops on 4 CPUs (phone): before, it failed (no drip heard). After, 10 of 10 passed
(the run before the hold fix was 9 of 10). Boss kit, boss-kit-side and Smudgy's unit tests 296/296; moo, smudgy-wired, smudgy (app),
sprite-cues 77/77; full typecheck clean.
Decision: docs/decisions/2026-12-15-board-effect-cues.md. Area page: bosses.md, "Its cues on a slow tick".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrSKAokvvE2qr7EU1y
