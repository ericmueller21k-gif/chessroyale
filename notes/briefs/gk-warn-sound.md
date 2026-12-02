# The God King's warning sound: our own, at half the loudness. Opus, high (sound design in code). Samples first

Eric, Dec 2: "the God King, his like warning sound, I don't know if that's ours or not. So if it's not, we'll need to rebuild that. But ...
turn it to about half of the volume it is now. It's just a little freaky, like a little obnoxiously loud." It isn't ours: `warn.mp3`
(his Last Stand: the blundered move lands, the red "??" warning) is Juhani Junkala's CC0 `sfx_lowhealth_alarmloop3` (two beeps, pitched
down) over `sfx_sounds_impact12` (packages/app/public/sounds/god-king/CREDITS.md); played at `sample("gkWarn", t, 0.85)` (sound.ts).
Branch `claude/gk-warn-sound` from main. Read CLAUDE.md, `.claude/LESSONS.md`, `docs/areas/god-king.md`, the menu sounds' code
(`packages/app/src/menu-sounds.ts`, made in code, on main once #1149 merges, else branch `claude/menu-sounds`) and how boss sounds are made in
code (`characters/*-sounds.ts`).
1. **Make it in code**, our own: still reads as "warning, something went wrong" for his Last Stand moment, but less freaky: no harsh
   alarm buzz, soft top (nothing harsh above ~6 kHz), and **half today's perceived loudness** (about −6 dB by loudness against today's
   warn at 0.85; measure as the menu sounds' tests do, against a move's knock). Three variants (W1, W2, W3), plus the old one for
   comparison.
2. **Samples first:** WAVs on `stills/gk-warn-sound` (never docs/): `compare.wav` (the old warning, then W1, W2, W3, a second apart) and
   each alone, a short README. Then STOP and report in 4 lines; the director sends them to Eric.
3. After his pick (you'll get a message): wire it (the warn.mp3 file and its CREDITS row go; a setting picks the variant; the level in
   settings), a test like the menu sounds' (made in code, under the level cap), god-king.md and the decision note. Lane: targeted.
Commits end only with `Claude-Session: <your session URL>`. American English.
