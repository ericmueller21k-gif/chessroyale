# Our own menu sounds (Dec 2, 2026)

Eric: "it's still too obnoxious and sharp and loud. Now we just need to make our own sound ... That was from the pack." Then, of a
first round of wooden taps and a chime (A to C): "those sounds are terrible. They should sound more synthy, like more of the Final
Fantasy style menu selection, just become our own."

- `menuSelect`, `menuOpen` and `menuClose` are made in code (`packages/app/src/menu-sounds.ts`): short synth blips in the style of a
  classic console RPG's menu cursor, written from nothing. The CC0 8-bit pack's three cuts and their `CREDITS.md` are deleted.
- One setting, `MENU_SOUND`: `select` is "D" (a two-note square blip, until Eric picks from `stills/menu-sounds`, `v2/`), "E" (a pulse
  ding) or "F" (a short bell); `level` trims all three.
- Kept from his first complaint: each select lasts about 60 ms (the old one 283), has no harmonic above 6 kHz and no click, and sits
  about 2 dB under a move's knock by the ear's weighting (the old one was 4.6 dB over).

## Round 3 (Dec 2, later)

Eric: "I think D is good for the select." Then, of open and close: "I'm asking for different variations I can try that are closer to
the original one that we had in there from the other author."

- `MENU_SOUND.select` is "D", its only choice now; E and F are deleted.
- Three open/close pairs, G, H and I, shaped like the pack's (open: three square notes stepping up, about 50 ms; close: two notes an
  octave apart), written from nothing, softer, with no hard stop. `MENU_SOUND.openClose` picks one: "G" until Eric picks from
  `stills/menu-sounds`, `menu-sounds/v3/`.
