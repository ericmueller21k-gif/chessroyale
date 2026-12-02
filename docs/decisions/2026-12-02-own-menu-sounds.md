# Our own menu sounds (Dec 2, 2026)

Eric: "it's still too obnoxious and sharp and loud. Now we just need to make our own sound ... That was from the pack."

- `menuSelect`, `menuOpen` and `menuClose` are made in code (`packages/app/src/menu-sounds.ts`). The three cuts from the CC0 8-bit
  pack and their `CREDITS.md` are deleted. Every place that plays them is unchanged.
- One setting, `MENU_SOUND`: `select` is "A" (a soft wooden tap, until Eric picks from `stills/menu-sounds`), "B" (a felt click) or
  "C" (a two-note chime); `level` trims all three.
- Measured by the ear's weighting: the old select was 4.6 dB louder than a move's knock, at 4,400 Hz. The new ones are about 6 dB
  under a move, at 480 to 1,000 Hz.
- Call: their body starts at 400 Hz, because a phone's speaker plays little below that.
