# Our own move and capture sounds: a first try (Fable, medium; about 1 hour; no game code changes)

**Eric, Dec 1:** "try to make our own sounds... those sounds are really special, they need to sound good... just two of the sounds, the
move sound and the capture sound, and then pair it next to the current ones we have, and I'll see if it's acceptable." Ideally "super
similar and still pleasant sounding" to today's.

**Today's defaults** (PyChess, GPL-3.0): `packages/app/public/sounds/move.mp3` and the capture beside it (see
`packages/app/src/piece-sounds.ts`, the first entry of `MOVE_SOUNDS` and `CAPTURE_SOUNDS`; sources in `public/sounds/SOURCES.md`).

**The job:** make two new sounds that are **ours** from scratch: synthesized in code (e.g. Python with numpy/scipy: a wooden knock is a
very short excitation through a few damped resonances, a little noise, a fast attack and a natural decay; a capture is a fuller, slightly
louder knock, perhaps two quick contacts). You may **measure** today's files (length, loudness, attack, decay, the main resonant
frequencies) to aim at the same feel, but never copy, resample, filter or layer their audio: nothing of PyChess's waveform may be in
ours. Make several candidates of each, listen by the numbers (spectrum, envelope, loudness against today's), and keep the best two of
each. Match today's loudness (LUFS) and length so they'd drop in.

**For Eric:** on branch `stills/own-sounds`: `current-move.mp3`, `current-capture.mp3` (copies of today's, for comparison only, never
shipped), `ours-move-a.mp3`, `ours-move-b.mp3`, `ours-capture-a.mp3`, `ours-capture-b.mp3`, and one `compare.mp3` that plays: today's move,
ours A, ours B, a pause, today's capture, ours A, ours B (half a second between). Plus the script that made ours (`make-sounds.py`) and a
short `README.md` (how each was made, the numbers against today's). No change to the game: if Eric likes one, a later PR wires it in.

**Finish:** push to `stills/own-sounds`; end with a short report (what you tried, which you'd pick and why). Commits end with only
`Claude-Session: <your session URL>`, no model name. American English.
