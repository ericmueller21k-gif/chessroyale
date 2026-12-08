**The 1024 × 768 flight-start flake (tiger.spec.ts:662, "Expected < 4, Received 4.58")**: the check, not the app. Nothing moves: the pump's box at mount and at the flight's first frame was the same in all 20 runs.
Cause: the check read the flight's declared start from `offsetLeft` / `offsetWidth` / `offsetHeight`, which round to whole px; the start is `--dx` / `--dy` frames of that width away (several frames at 1024, the pump far left), so half a px of rounding came to 2 to 4.6 px, by the target square.
Fix: the check reads the frame's computed `left`, `top`, `width` and `height` (fractions of a px). No tolerance changed; no app change.
Before: 6 of 20 failed at 1024 × 768 (2.1 to 4.6 px off). After: 20 of 20 passed (0.05 to 0.09 px off). (`--repeat-each 20 --project desktop --trace off --retries 0`, 1024 alone.)
Changed checks: tiger.spec.ts "Babur's pump on a computer …", the flight's declared start read at sub-pixel precision (was whole-px); same bound, < 4 px.
