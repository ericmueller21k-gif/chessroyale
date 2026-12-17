Chess Town's button: snowy looks while the town's snow is on (Eric, Dec 17)

**What changed**
- While the town's snow is on, the home's Chess Town button draws every look snowy: day, dusk and night, in both pictures (A, the skyline; B, the square).
  - "On" uses the same `snowOn` as the street: settings.ts `SNOW`, Nov 30 to Feb 27, Central time. `?snow=1|0` forces it.
  - After that window the plain looks come back on their own. There's no new setting.
- `home-art/looks.ts`: `townLook(ch, sky, snow)` makes one pass over the drawings.
  - The ground turns to snow, and each part gets a 2-pixel cap on its top wherever nothing covers it, in the street's snow color, tinted by the sky.
  - Lit windows, lamps, the flag, the pieces and the pawns stay bare.
  - The parts, places and idle loop are unchanged.
- `home-art/town.ts`: `pickSnow` / `TOWN_SNOW`, read once at page load. Home.tsx sets `data-snow="on"`.
- styles.css: `.fd-town[data-snow]::before` adds light snowfall: one CSS layer that slides on the compositor, sits under the words and holds still under reduced motion.

**What players see**: through Feb 27, snow on the roofs, the treetops, the tower, the spire and the poles, snowy ground, and flakes falling over the button. Its size, place and words are unchanged.

**Changed checks (old → new)**
- `e2e/home-polish.spec.ts`, "Chess Town's button under day, dusk and night…" now also checks:
  - no snow in June;
  - snow on Dec 20, with the same boxes as without it;
  - `?snow=0` turns it off;
  - plain on Mar 1;
  - `?snow=1` turns it on.
  Nothing was removed, and this test isn't an eric.md guard.
- New unit test `home-art.test.ts`, "snow on Chess Town's button".

**Lane**: light/targeted. Stills: `claude/home-town-snow-stills`.
