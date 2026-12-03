# The God King's Last Stand warning, ours (Dec 2, 2026)

Eric: "the God King, his like warning sound, I don't know if that's ours or not. So if it's not, we'll need to rebuild that. But ...
turn it to about half of the volume it is now. It's just a little freaky, like a little obnoxiously loud." Of a first round (W1 to W3,
new sounds): "They should just be trying to match what we already have." Of the second (W4 to W6, copies): "W4 is good."

- The warning was `warn.mp3`, a CC0 8-bit alarm over an impact. It is now made in code (`god-king-sounds.ts`, `godKingSound("warn")`),
  and the file, its `CREDITS.md` row and its step in `scripts/god-king-last-stand-sounds.py` are gone.
- W4 copies the old file's shape as measured: four 60 ms beeps (at 0, 117, 236 and 354 ms), each a narrow pulse wave warbling 1,000,
  880, then 1,000 Hz, the first on an impact. No harmonic is made above 6 kHz; the old one had strong ones up to 13 kHz.
- Its level is 6 dB under the old one as the game played it (at 0.85), measured by A-weighted loudest 30 ms (−23.4 dB against −17.4)
  and by LUFS (−25.6 against −19.0). That puts it a little under a move's knock. `GOD_KING_WARN.level` in settings.ts trims it.
- The call: W5 and W6 (rounder, lower) were dropped from the code once Eric picked; `GOD_KING_WARN.sound` records the pick.
