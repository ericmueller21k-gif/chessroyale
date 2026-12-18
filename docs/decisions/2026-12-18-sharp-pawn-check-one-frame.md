# The street's sharp-pawn check reads one held frame (Dec 18, 2026)

`e2e/town-street-render.spec.ts`, "your pawn and its ride drawn sharp on the street… 0.94 times" (a guard of Eric's sharp-pawn rule,
docs/rules/eric.md), flaked on PR #1471's run: drawn 1.09 against its own 1.01. The pawn was sharp. The check compared a screenshot with
the ride's picture read about 2 s later, and the chirp's idle frames differ: the bird's front hides a different part of the pawn in each,
so their own grey is 1.01, 1.08 or 1.14. It reproduced locally 1 in 10, with CI's exact numbers.

**Change (test only; needs Eric's OK, as it edits a guard):** the box, the screenshot and the picture are read inside `townHeld` (the
frames held), so all three come from one frame. The assertions and the 1.05 margin are unchanged. Held, the drawn grey was 0.94 to 0.955
times its own in 48 samples over all 10 idle frames: nearest at 0.94x, as `town/sharp.ts` `SHARP_DOWN` says. A filtered pawn would be
about a pixel wider (near 1.8 times). 20 of 20 runs passed.
