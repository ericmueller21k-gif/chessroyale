# The Holiday Dungeon's gate in Chess Town (Dec 18, 2026)

The dungeon's way in from the town (Eric's brief, `docs/briefs/holiday-dungeon.md`; the plan,
`docs/decisions/2026-12-17-holiday-dungeon-plan.md`, "The entrance in Chess Town"): the west gate, the town wall's arch left of the
Colosseum. This page covers the gate only. The maze behind it is `dungeon-tokens.md` (on its own branch), the minions are
`dungeon-minions.md`.

## When it is open

**Open since Jan 1, 2027, for the playtesters** (Eric): `from` is set and `until` is empty, which means open with no last day and no countdown.

- `HOLIDAY_DUNGEON` in `packages/core/src/settings.ts`: `name`, `from`, `until` (dates in Central time, both days included). Both dates
  are empty for now, so players see the plain gate until launch.
- Wherever the dungeon's page is allowed (admins, a server with `TEST_SWITCHES` on, the local dev server: `testSwitchesAllowed`, the same
  answer as `App.tsx` `dungeonAllowed`), the gate is open whatever the date: dressed, its card, its wreath on the map and Enter, with no
  address trick (the director, Dec 19: `docs/decisions/2026-12-19-dungeon-gate-admins.md`). An admin's account that loads after the
  town opened counts from the next visit.
- `/town?dungeon=1` holds it open and `?dungeon=0` shut, whatever the date. It is a test switch (`test-switches.ts` `dungeonAsked`:
  an admin, a server with `TEST_SWITCHES` on, or the local dev server), so for players the address does nothing and only the dates
  open the dungeon (the director, Dec 18).
- The town decides once as it opens (`town/dungeon-gate.ts` `gateDress`, read by `TownScreen`). A town left open across the first or
  last day changes on the next visit.

## What players see while it is open

- **The gate dressed for the holidays**: a wreath where the crown roundel was, candy-cane pilasters and a string of lights round the arch
  that blinks in two turns (`town/wall.ts`, `WallSpec.dress`; two frames, 640 ms each). Only the west gate's outer face wears it: its
  sides, back, roof and every other wall are the plain ones.
- **A "!" over the gate** (Eric, Dec 19: "a big exclamation above this ... so people see that it's there"): a pixel-art "!" in the maze's
  "!" colors (gold, a dark brown edge), a little solid with a darker side and a light edge on its face, floating over the middle of the
  gate's top and bobbing slowly up and down (1.8 s a bob, about an eighth of its height). It's sized by the gate on the screen, about
  1.2 squares tall, from 40 px (so it reads from across the plaza) to 72 px up close (`TOWN_FEEL.gateBang`). It shows whole up to the
  fog's end and fades over the squares the gate melts away over.
- **The candy-cane trail to the gate** (Eric, Dec 20: "a little festival trail ... like an entrance you'd see at like a amusement park";
  `town/candy-trail.ts`, [decision](../decisions/2026-12-20-candy-trail.md)): an L of 15 squares from (22, 36) on Colosseum Row, where
  Eric stood in his screenshot, west to the gate's column and north to the square before its arch. Small candy canes stand on both edges,
  about two squares apart (`TRAIL_LINES`), on the lines between squares and never solid, so nobody's walking changes. A string of lights
  dips between each two poles, its bulbs blinking in two turns every 0.9 s (the gate's own colors).
- **Its card**: a tap on the gate (or on the wall's own squares) walks you to the square in front of the arch (15, 43) and opens a card
  with the dungeon's name, a clock with the days left ("42 days left", "1 day left", "Last day"; no line with no last day set) and
  **Enter**. You never walk through the gate.
- **Enter**: out of the town and into the dungeon's maze (`docs/areas/dungeon-tokens.md`), at its address `/dungeon-tokens`. The maze's
  **Back** asks "Leave the dungeon?", then puts you back in Chess Town on the square where you stood at the gate; a minion's fight in between changes nothing about
  that. The app gives the town this way in (`App.tsx`, `enterDungeon` as `onDungeon`) only where the dungeon's page itself is allowed
  (`dungeonAllowed`: admins and the test switches for now, one answer for the page and for Enter). Anywhere else Enter is greyed and
  says "Coming soon".
- **The map**: the large map marks the gate with a wreath (`TownMap.tsx`, `data-icon="dungeon"`); a tap on it closes the map and walks
  you to the gate. The small map's picture is the same every day.

Shut, none of this shows: the gate is the wall it always was.

## How it is drawn (and what it costs)

The frame rate rule (`docs/rules/eric.md`, "Keep the frame rate") shaped this: nothing is painted on the device and nothing new runs
per frame.

- The dressed gate is a second picture of the same wall, made at build time. `town/bake.ts` bakes the plain town as before, then the
  dressed town's wants that the plain one lacks: three names (`wall-…-holiday#0`, `#1` and its roof), in the same district page as the
  plain gate. They are not in the loading order, so they change no other picture's place.
- Measured with `scripts/bake-town.ts`: the district's page went from 34 to 36 pictures and 35 to 40 KB; the whole bake from 3011 to
  3014 names, 1.69 MB either way.
- The town picks the dress as it builds its picture list (`makeTownArt(homes, figures, dress)`), in both renderers. The blink is the
  engine's existing idle animation (as a lit window's): one comparison a frame, a UV swap when the frame turns.
- The "!" (`town/gate-bang.ts`, drawn by `engine3d.ts gateBang`): one 8 × 20 picture made once and put on the engine's label pages
  under the loading card (`Town3D.warmUp`); a frame places it as one crisp label (as the "zzz" is), at a whole number of device pixels
  a pixel of its art, over the gate's drawn top (`manifest.tops`, as a home's name). A shut gate costs one comparison a frame. Measured
  on the town's `@perf` specs (phone, CPU slowed 4x) against main: no difference beyond the runs' own spread (the busy town's "our parts"
  3.0 to 5.4 ms a frame on the branch, 5.4 to 5.8 on main in the same hour). Why a label in the world and not a page element: the
  decision, `docs/decisions/2026-12-19-gate-bang.md`.
- The trail (`world-town.ts trailWorld`): each pole a sprite (left out when it stands between the camera and you, as a tree is), and
  each string a picture standing upright from one pole's foot to the next (an open block of one extra after every box's block, so the
  boxes keep their indexes; not solid, never tapped, left out on the near side as a wall is). Its three pictures (the pole, the string's
  two frames) are baked with the dress under `candy-trail-*`, filed in `common` since the poles span districts: 3,014 to 3,017 names,
  1.69 MB either way. The blink is the engine's idle animation. Seen straight along a leg, a string is edge-on and thin. The frame rate,
  measured on the town's `@perf` spec: the PR's note.
- Not built: engine lights or halos on the bulbs (the gate's and the trail's) and the beam of light from the plan's still. Nobody could measure them without a
  browser, so they wait.

## Hooks and tests

- `__townAt("dungeon")`: where to tap the gate (test switches on). `__town3d().trail`: the trail's poles and its strings as the world has them.
- `packages/app/test/dungeon-gate.test.ts`: the dates, the days-left lines, the dress being the west gate's alone, the bake's three new
  names, the card and the map mark; the "!"'s picture (its colors, one clear row between the bar and the dot) and its bob; the trail (an L of 10 to 15 walked squares to the door, its poles on the lines between walked squares and clear of the
  lamps, tables, statues and pieces, its pictures in the dressed town's list alone, each string from a pole to the next).
- `e2e/dungeon-gate.spec.ts`: open, the trail's poles and strings in the world, the "!" over the gate (whole, above the wall, at least 30 px tall), the tap, the card and the map's
  wreath; shut, no trail and no "!"; Enter into the maze and its Back to the gate; shut, no
  card and no wreath.

## Still to do

- Show progress on the card ("3 of 8 won") once the dungeon's saving is on main.
- At launch, set both of `HOLIDAY_DUNGEON`'s dates (60 days). The page is already open to anyone signed in while the dungeon is (`App.tsx`, `dungeonAllowed`).
- Set `HOLIDAY_DUNGEON`'s dates at launch.
