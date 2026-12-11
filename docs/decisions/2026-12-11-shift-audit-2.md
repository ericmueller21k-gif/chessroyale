# The shift audit's open findings, fixed (Dec 11, 2026)

- **Eric (Oct 18, 25):** nothing hidden, nothing shifts. The Dec 11 audit left six containers that changed size; each now keeps one size.
- **The calls:** the 50 v 50 clock pill keeps the seconds' place with a gray "–" in the reveal. The 1 v 1 "Your move" chip is one width
  (180 px) and stays, empty, through the overlay. At 900 to 1099 px Squads' strip sits over the panel, so the
  panel's changing height has nothing under it. Squads' row clocks keep the ▼▼ room. The dock's boss face and the level arrow no longer change the line's height or the name column's width.
- **Why:** each was the least CSS that kept its box; markup and CSS, no new logic. Map: `docs/areas/screen-containers.md`.
