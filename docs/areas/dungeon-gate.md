# The Holiday Dungeon's gate in Chess Town (Dec 18, 2026)

The dungeon's way in from the town (Eric's brief, `docs/briefs/holiday-dungeon.md`; the plan,
`docs/decisions/2026-12-17-holiday-dungeon-plan.md`, "The entrance in Chess Town"): the west gate, the town wall's arch left of the
Colosseum. This page covers the gate only. The maze behind it is `dungeon-tokens.md` (on its own branch), the minions are
`dungeon-minions.md`.

## When it is open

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
- **Its card**: a tap on the gate (or on the wall's own squares) walks you to the square in front of the arch (15, 43) and opens a card
  with the dungeon's name, a clock with the days left ("42 days left", "1 day left", "Last day"; no line with no last day set) and
  **Enter**. You never walk through the gate.
- **Enter**: out of the town and into the dungeon's maze (`docs/areas/dungeon-tokens.md`), at its address `/dungeon-tokens`. The maze's
  **Back** puts you back in Chess Town on the square where you stood at the gate; a minion's fight in between changes nothing about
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
- Not built: engine lights or halos on the bulbs and the beam of light from the plan's still. Nobody could measure them without a
  browser, so they wait.

## Hooks and tests

- `__townAt("dungeon")`: where to tap the gate (test switches on).
- `packages/app/test/dungeon-gate.test.ts`: the dates, the days-left lines, the dress being the west gate's alone, the bake's three new
  names, the card and the map mark.
- `e2e/dungeon-gate.spec.ts`: open, the tap, the card and the map's wreath; Enter into the maze and its Back to the gate; shut, no
  card and no wreath.

## Still to do

- Show progress on the card ("3 of 8 won") once the dungeon's saving is on main.
- At launch, open the dungeon's page to everyone in the one place that answers for it and for Enter (`App.tsx`, `dungeonAllowed`).
- Set `HOLIDAY_DUNGEON`'s dates at launch.
