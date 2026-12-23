# Squads final: teammates' name tags never cover each other

Layout audit, finding 93. In the Squads final, two moves to the same square put both name tags in one spot ("You" under "Coffeehou…"),
and long tags covered their neighbors on phones.

**What players see**
- Each square has one tag, with a pill for every teammate whose pick lands there. Yours is still green.
- Tags that would touch move apart to the nearest free place. A new pick doesn't move the tags already up.
- Names are whole up to 16 letters (they were cut at 10), still 11 px. A bot or a name of several words still shows its last word.
- Tags stay inside the board. On the top rank they hung about 8 px over its edge.
- There is no new text.

**How:** `placePickTags` (`squads-view.ts`) is a small pure function. `PickTags` measures only when a pick or the board's size changes.

**Checks**
- New e2e in `squads-play.spec.ts`: "the final's name tags (Dec 23)…", five groups of picks from both sides at all nine sizes and
  320 x 568. It fails on main.
- New unit tests in `squads-view.test.ts`: on the board, never overlapping, and steady when a pick comes in.
- Run locally and passing: the final's three e2e tests, the unit tests of `squads-view` and `move-replay`, and the typecheck.
- Changed or removed checks: none.

Stills (before and after, nine sizes and 320 x 568 in light, two in dark): `stills/layout-fixes-11` at `ae886882b`.

Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
