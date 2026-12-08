## Battle Tower beside the board: words at heads, nothing cut off, the turntable, the right column (brief: tower-side-panel)

Targeted lane (shared placement and layout). Decision: `docs/decisions/2026-12-08-tower-side-panel.md`.

**What changed (player-visible)**
- A boss's words now stand at his head after his entrance. Cause: a kept line was only checked for "how far above his head", never "above his head", so a line said while his entrance drew him low stayed at his feet (`speech-place.ts` `stillFits`). Fixed for every boss and every screen with a boss beside the board.
- The God King and your pawn are whole on a floor's first screen: the side sizes were measured before the dock laid out (1.7 where 1.45 fit) and never again. `watchSides` measures again as the board and the dock's figures change size (Boss alone too). A short (about 0.25 s) correction can still show under the "Loading the boss" card.
- Floors of 2 or 3 bosses stand on a turntable (computer and tablet held across). The boss to move is front and center at the lone-boss size; the others stand behind, smaller and a touch darker. The disc turns 0.6 s each turn; with two bosses it swings back and forth, and reduced motion gets a short fade. Your pawn and the God King keep one size on every floor (before, they shrank on floors of several).
- Right column (computer): "Battle Tower" larger, "Floor N" under it, the hearts under that, the gear at the top right. The hearts left the H1 corner. The three icons by the gear are admin test tools (Ultimate now, Engine move, Win this match); players never see them.
- The Moves box is about twice as tall on a computer and a tablet held across, down to 12 px over your pawn and the God King. The God King's tallest beat may cross its foot for a moment. In a party the chat keeps 150 px over the team (worked out from the CSS; a party still was not taken).
- Phones and the upright tablet: unchanged (the strip keeps its title and hearts).

**Stills** (on this branch): `notes/assets/tower-side/mockup.png` (floors of 1, 2 and 3 at every wide key size, plus a phone and the upright tablet), `rotation.gif` (one turn), `words-a.png` / `words-b.png` / `words-c.png` (all 15 tower bosses with a line up, at all 8 key sizes). I looked at every cell. The idea holds at each size. At 900 × 700 and 1024 × 768 the bosses stay at 1× (the old rule for that width), so the turntable is small there.

**Checks (old → new)**
- `e2e/battle-tower.spec.ts` "the split bar as an accordion": the title check `text "Battle Tower · Floor 4", x [0, 0], title over the gear's middle` → `words ["Battle Tower", "Floor 4"], hearts in it, left edge = Moves box's, before the gear, over the Moves box`. Its `floorThenMatch` helper reads `.tw-strip, .tw-col-title` (was `.tw-strip`). The same applies to `e2e/tower-party.spec.ts`.
- New: `e2e/boss-side.spec.ts` "<boss>'s words said through his entrance stand at his head once he's in" (Smudgy and Moo, 1366 × 768 and 390 × 844). It fails without the fix (194 px below his head). It's a new test in a file that guards Eric's Nov 4 rule; none of that file's existing checks changed.
- New: `packages/app/test/tower-side.test.ts` "the turntable".
- Ran locally: the two tower specs above on desktop, the new boss-side check on both projects, and the unit tests of the touched modules.

**For the director:** the turntable's back bosses are mostly hidden behind a wide front boss (Folio's wings, Grex), since the front one must keep the lone size in a column of about 280 px. Lessons: `.claude/LESSONS.md` "A kept place is checked against what it promises".
