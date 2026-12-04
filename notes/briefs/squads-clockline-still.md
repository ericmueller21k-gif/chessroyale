# Squads clock line: names and clocks never move (Haiku, medium; light lane)

Read `notes/briefs/rules-common.md` first, then `docs/rules/eric.md` ("Nothing hidden, nothing shifts") and `.claude/LESSONS.md`.
Branch `claude/squads-clockline-still` from `origin/main`.

**Eric (Dec 4, two phone stills in `notes/briefs/assets/squads-clockline-*.jpg`):** under the Squads board, "Rooks 2:04 ▼▼ ...
Towers 2:44 ▼" sits in one place, then when the green free-seconds pill "⟲ 3.6" shows between them, both teams' names and clocks
slide outward. "They really shouldn't ever move once they've established their position on the screen... better we just have
empty space between."

**The cause** (packages/app/src/screens/SquadsMatch.tsx ~line 272, the `sq-clockline`; styles.css `.sq-clockline` ~20131):
`.sq-clockline` is `inline-flex` and centered, and its children change width: the `.sq-free` pill is empty, then "free 3.6" or
the replay icon and "3.6"; the drain arrows (▼ vs ▼▼) after each clock change width too. So everything re-centers.

**The fix (CSS and markup only, no logic):**
1. Make `.sq-clockline` a 3-column grid: `grid-template-columns: 1fr auto 1fr`, left side `justify-self: end`, right side
   `justify-self: start`, the whole line as wide as its container. The middle `.sq-free` slot always rendered (it already is
   while a match is live) with a fixed `min-width` that fits its widest content ("free 10.0" and the replay icon + "10.0") at
   every key size, so its width never changes; it can be empty and invisible, but it keeps its box.
2. The drain arrows after each clock: a fixed-width box that fits "▼▼" (or the widest there is), so ▼ vs ▼▼ vs none never moves
   the clock or the name.
3. Check the narrow-phone rules under the same selectors (~20151 on) still hold.
Same for any other clock line that shows the same pieces (Mercenary chips: the "+20s" button appears only on your side: give
it a reserved box too, or show it greyed, per "nothing hidden").

**Prove it:**
- One focused check added to the existing Squads e2e spec that plays a match (find it via `node e2e/ci-select.mjs files
  packages/app/src/screens/SquadsMatch.tsx`): read both `.sq-clockline-side` boxes' x positions, wait for the free pill to show
  a number, read them again: equal within 1 px.
- The key-sizes sheet: `node scripts/key-sizes.mjs <out.png> <path>` on a Squads match with bots (find how the existing Squads
  e2e reaches one), all 8 sizes; look at every cell yourself: the line must look right and fit in each.
- typecheck, the app's unit tests.

Push to the branch at each real step. Write `.pr-body.md` (what changed, the player-visible change, checks added), a five-line
decision note `docs/decisions/2026-12-04-squads-clockline-still.md`, update `docs/areas/squads.md` if it describes the line, and
push a `.done` file. Don't open a PR. Commit messages end with only the Claude-Session line.
