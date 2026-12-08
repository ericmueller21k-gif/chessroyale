# The Battle Tower beside the board (Dec 8, 2026)

Eric, Dec 7 (floors 13 and 14, his computer): Smudgy's words at his feet; the God King cut
off at the right; "Battle Tower" larger, "Floor 13" and the hearts under it; the Moves box about twice as tall; floors of two or three
bosses on a turntable. Brief: notes/briefs/tower-side-panel.md.

**Why the words kept coming back.** Every fix placed a line well, then kept it: a kept line is only checked by `stillFits`, which asked
"how far over his head" but never "over his head". A line said during an entrance (his head drawn low) was placed by his feet and kept
there once he stood. Now a kept line above him must be above his head (speech-place.ts), and `e2e/boss-side.spec.ts` says a line during
the entrance and measures it after (without the fix: 194 px below his head).

**Cut off:** the side sizes were measured once, before the dock had laid out (1.7 where 1.45 fit). `watchSides` measures again as the
board and the dock's figures change size. A floor of several never sized your pawn and the God King at all; the turntable runs the same fit.

Calls:
- Two bosses swing back and forth (120° apart): straight behind would hide the back boss.
- Behind: 0.72 size, a touch darker.
- The God King's tallest beat may pass over the Moves box's foot for its moment.
- A party's chat keeps 150 px under the moves.
