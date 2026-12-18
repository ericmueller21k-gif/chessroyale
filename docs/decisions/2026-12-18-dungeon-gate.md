# The Holiday Dungeon's gate: a second baked picture, picked once (Dec 18, 2026)

Eric's brief puts the dungeon's way in at the wall's gate left of the Colosseum, dressed for the holidays, with a card "like how the
Coliseum is". His rule the same week: nothing built for the dungeon may slow the frame rate, and pictures load once.

**Decided:**

- The dress is a second picture of the west gate (two frames for the blinking lights), made at build time and kept in the town's bake
  beside the plain one. The town chooses between them once as it opens (`gateDress`: `HOLIDAY_DUNGEON`'s dates in Central time, or
  `?dungeon=1|0`). No picture is painted on the device and no new code runs per frame. Cost: three names, about 5 KB in one district.
- No engine lights, halos or beam yet: they can't be measured without a browser.
- The card shows the name, the days left and Enter, greyed with "Coming soon" until the dungeon's page is on main and the app passes
  `onDungeon`. The progress line waits for the dungeon's saving.
- The dates are empty, so players see nothing until launch.
- The large map marks the gate with an icon; the small map's picture is untouched.

Area page: `docs/areas/dungeon-gate.md`.
