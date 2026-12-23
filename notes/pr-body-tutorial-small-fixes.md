# Nothing covers a Victory screen or the tutorials' question to skip

Four small things found by playing the tutorials and a first hour with fresh eyes. Only the first reaches players now; the rest waits for `TUTORIAL.live`.

**What changes**
- **The Welcome Crate's box opens on home alone.** It covered a real first Victory, and in the 50 v 50 and Battle Tower tutorials the result the narrator was explaining. Home shows it after a first finished game, one pop-up a visit. The reward card still opens over the end screen, as Eric asked on Nov 22.
- **"Skip this tutorial?" is on top of your pawn.** In the opening of all five parts the pawn in the beam was drawn over the question and over the card after it.
- **50 v 50 ends on a position with one checkmate, Qxg8#.** It had three: two were refused, and the review called another one best. Two scripted moves before it changed; the scores come from the same script and engine as before.
- **Each part's end card says "Finish all five to open a Welcome Chest."** until all five are done, and the Squads card has "Next: Battle Tower", which starts that part as the tutorials' list does.

**Lane:** targeted.

**Changed checks.** None changed or removed. Added: in `tutorial-kit.spec.ts`, the question and its card look the same with the opening there as without it, in every part; the crate's box is absent from a boss battle's, a tower floor's and both tutorials' Victory screens, then shows on home; every end card names the chest, fits 360 x 640 and leads on. In `tutorial-crowd.test.ts`, the last position has exactly one mate, and it scores best.

**Checked:** typecheck; the tutorials' unit tests (86 passed); on this branch the kit, 50 v 50 and Welcome Crate specs (48 passed). The same changes on top of #1730's branch: those and the Squads, tower, Welcome Chest, champion capsule and quests specs (104 passed).

**Stills:** `two-finds-skip.webp` and `two-finds-crate.webp` (before over after) and `two-finds-cards.webp`, on `stills/tutorial-kit`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz
