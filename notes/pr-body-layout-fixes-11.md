# Squads final, reveal and 50 v 50: names on the board never cover each other

Layout audit, finding 93 (the Squads final), and the same fault on the reveal and the 50 v 50's ghosts. Two moves to one square put both
names in one spot, and long names covered their neighbors on phones.

**What players see**
- **The final:** each square has one tag, with a pill for every teammate whose pick lands there. Tags that would touch move apart to the
  nearest free place, and a new pick doesn't move the tags already up.
- **The reveal (the final, Pairs, Classic):** each move keeps its own tag, placed the same way. No tag moves while the reel steps.
- In both, names are whole up to 16 letters at 11 px (they were cut at 10 letters) and stay inside the board.
- In the reveal, "You" is now the name lit as yours. Before, it was the first name in the tag, even a teammate's.
- **50 v 50 and raids:** different moves to one square share one name and one "+N" (the voters of all of them). The vote box still counts
  each move. Once the winner lands, its square shows only that move's voters.
- There is no new text.

**How:** `components/NameTags.tsx` places the tags for the final and the reveal, and measures only when names, squares or the board's size
change. `CrowdGhosts` groups its tags by square.

**Checks**
- New in `squads-play.spec.ts`: "the final's name tags (Dec 23)…" and "the reveal's names (Dec 23)…", at every key size and 320 x 568.
- New in `crowd.spec.ts`: "the 50 v 50's ghosts (Dec 23)…", at every key size. All three new checks fail on the code before.
- New unit tests in `squads-view.test.ts`: tags on the board, never overlapping, and steady when a pick comes in.
- Changed, in "the final (a test lobby)…" (`squads-play.spec.ts`): Lock in's place read right after the window went back to 390 px →
  waits for the 390 px page, then the same comparison. On a busy machine it once read the sideways tablet's page. No `eric.md` guard.
- Run locally on the merged branch and passing: those e2e tests, the final's two, 55 unit tests, the typecheck.

**Left as is:** the reveal's caption above the board still cuts names at 10 letters. At 320 px, with one person watching, a 16-letter name
needs 235 px and gets 221, so the line would wrap and push the board down.

Stills, before and after: `stills/layout-fixes-11` at `ae886882b` (the final) and `stills/reveal-name-tags` at `d611ea233` (the reveal, seen
from opposite sides because the squad's color is random, and the 50 v 50).

Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
