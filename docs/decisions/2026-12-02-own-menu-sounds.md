# Our own menu sounds (Dec 2, 2026)

Eric: "the sound that I've told you has been bothering me. Like when you click items and you equip things, it's still too obnoxious
and sharp and loud. Now we just need to make our own sound ... I don't think we made that sound, right? That was from the pack."

- **What changed:** `menuSelect`, `menuOpen` and `menuClose` are made in code (`packages/app/src/menu-sounds.ts`, the bosses' synth).
  The three cuts from Juhani Junkala's CC0 8-bit pack and their `CREDITS.md` are deleted. Every place that plays them is unchanged.
- **One setting:** `MENU_SOUND` in settings.ts. `select`: "A" (a soft wooden tap, the default until Eric picks), "B" (a muted felt
  click that drops in pitch) or "C" (a gentle two-note chime). `level`: all three sounds louder or softer.
- **Why the old one grated (measured):** at its Nov 28 level the select's loudest 30 ms were still 4.6 dB louder than a move's knock
  by the ear's weighting, with its energy at 4,400 Hz. The new selects are about 6 dB under a move (11 dB under the old one), their
  energy between 480 and 1,000 Hz, next to nothing above 3,000 Hz.
- **Calls made:** the body sits at 400 Hz and up, because a phone's speaker plays little below that. The sounds are made as they
  first play (under a millisecond each), so nothing warms them. Candidates to hear: branch `stills/menu-sounds`.
