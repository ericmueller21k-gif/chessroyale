# Our own move and capture sounds: a first try (Dec 1, 2026)

Eric, Dec 1: "try to make our own sounds... just two of the sounds, the move sound and the capture sound, and then pair it
next to the current ones we have, and I'll see if it's acceptable."

**Listen to `compare.mp3` first** (about 5 seconds): today's move, ours A, ours B, a pause, today's capture, ours A, ours B,
half a second between each.

| File | What it is |
| --- | --- |
| `current-move.mp3`, `current-capture.mp3` | Today's defaults (PyChess, GPL-3.0), byte-for-byte copies. For comparison only. |
| `ours-move-a.mp3` | **Close.** Aimed straight at today's knock: same length, loudness, attack and where the energy sits. |
| `ours-move-b.mp3` | **Round.** The same knock about a semitone deeper, softer at the start, rings a touch longer. |
| `ours-capture-a.mp3` | **Close.** A bright piece-on-piece click, a beat (153 ms), then the soft landing on the board, as today's. |
| `ours-capture-b.mp3` | **Warm.** The same shape with less bite in the click and more body. |
| `compare.mp3` | The side-by-side above. Holds PyChess audio, so it is for listening only, like the two `current-` files: never shipped. |
| `make-sounds.py` | The script that made ours: `python3 own-sounds/make-sounds.py` (numpy and ffmpeg). `--all` also writes all eight candidates. |

No game code changed. The four `ours-` files are the same format and the same size in bytes as today's (mono, 44.1 kHz,
96 kbit/s mp3; 1,298 and 3,806 bytes), so the one Eric likes can replace `move.mp3` or `capture.mp3` in a later PR.

## How ours are made

All in code, from nothing: no samples and no recordings. One contact is a very short push (a smooth bump under a
millisecond long, plus a pinch of noise) that rings a handful of damped resonances: sines that die away, the high ones
in 2 to 3 ms, the low ones in about 10 ms. That is what a small block of wood does when it is tapped.

- **Move:** one contact through nine resonances between 225 and 1,200 Hz, most of the energy from 660 to 1,080 Hz.
- **Capture:** a hard click (nine resonances up to 3 kHz, strongest around 1.9 to 2 kHz), then 153 ms later a quiet,
  low landing (strongest at 335 Hz, 15 dB under the click), and 13 ms after that a still quieter settle.

Today's files were **measured only**: length, loudness, attack, decay, the main resonances and how the energy splits
across the spectrum. The targets are plain numbers in the script. None of PyChess's audio is in ours: nothing copied,
resampled, filtered or layered.

## The numbers against today's

Measured on the decoded mp3s. Loudness is K-weighted energy (the LUFS weighting) over one 400 ms block: the files are
far shorter than the 400 ms a LUFS meter needs, so this is the like-for-like version of it. "Attack" is from 10% of
the peak to the peak. "Falls" is how long after its loudest point the sound is 10, 20 and 30 dB quieter.

| file | ms | LUFS (400 ms block) | peak dBFS | attack ms | falls 10 / 20 / 30 dB after (ms) | centroid Hz | energy % in 0-200, 200-500, 500-1000, 1000-2000, 2000-4000, 4000-22050 Hz |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `current-move.mp3` | 42 | -31.3 | -3.9 | 0.7 | 4 / 7 / 19 | 837 | 1 / 3 / 68 / 27 / 0 / 0 |
| `ours-move-a.mp3` | 42 | -31.3 | -6.2 | 0.7 | 6 / 10 / 13 | 826 | 0 / 7 / 66 / 27 / 0 / 0 |
| `ours-move-b.mp3` | 42 | -31.3 | -6.2 | 3.0 | 6 / 11 / 14 | 740 | 0 / 7 / 76 / 16 / 0 / 0 |
| `current-capture.mp3` | 239 | -29.4 | -5.6 | 1.0 | 4 / 12 / 28 | 1765 | 2 / 11 / 9 / 51 / 24 / 2 |
| `ours-capture-a.mp3` | 239 | -29.3 | -3.5 | 1.3 | 3 / 9 / 19 | 1454 | 3 / 18 / 12 / 50 / 18 / 0 |
| `ours-capture-b.mp3` | 239 | -29.4 | -3.9 | 1.3 | 3 / 11 / 22 | 1159 | 3 / 29 / 20 / 35 / 12 / 0 |

All eight candidates (`--all`):

| file | ms | LUFS (400 ms block) | peak dBFS | attack ms | falls 10 / 20 / 30 dB after (ms) | centroid Hz | energy % in 0-200, 200-500, 500-1000, 1000-2000, 2000-4000, 4000-22050 Hz |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `cand-move-close.mp3` | 42 | -31.3 | -6.2 | 0.7 | 6 / 10 / 13 | 826 | 0 / 7 / 66 / 27 / 0 / 0 |
| `cand-move-round.mp3` | 42 | -31.3 | -6.2 | 3.0 | 6 / 11 / 14 | 740 | 0 / 7 / 76 / 16 / 0 / 0 |
| `cand-move-crisp.mp3` | 42 | -31.3 | -5.2 | 0.6 | 5 / 9 / 13 | 863 | 0 / 6 / 62 / 32 / 0 / 0 |
| `cand-move-settle.mp3` | 42 | -31.3 | -6.2 | 0.7 | 6 / 10 / 13 | 822 | 0 / 7 / 66 / 27 / 0 / 0 |
| `cand-capture-close.mp3` | 239 | -29.3 | -3.5 | 1.3 | 3 / 9 / 19 | 1454 | 3 / 18 / 12 / 50 / 18 / 0 |
| `cand-capture-warm.mp3` | 239 | -29.4 | -3.9 | 1.3 | 3 / 11 / 22 | 1159 | 3 / 29 / 20 / 35 / 12 / 0 |
| `cand-capture-tight.mp3` | 239 | -29.4 | -3.7 | 1.3 | 3 / 9 / 19 | 1388 | 3 / 21 / 11 / 47 / 16 / 0 |
| `cand-capture-quick.mp3` | 239 | -29.4 | -4.0 | 1.3 | 3 / 9 / 19 | 1207 | 6 / 32 / 9 / 39 / 14 / 0 |

What the numbers say:

- **Length and loudness match exactly** (42 and 239 ms; −31.3 and −29.4 LUFS), so neither would sound louder or quieter
  in the game.
- **Move A** has today's attack (0.7 ms) and today's spread of energy (two thirds from 500 to 1,000 Hz, a quarter above).
  Its peak is 2 dB lower for the same loudness, and its tail ends sooner (30 dB down after 13 ms, today's 19 ms): ours
  is a slightly drier knock.
- **Capture A** has today's two contacts at today's spacing, and half its energy from 1 to 2 kHz like today's. It has a
  little more body (200 to 500 Hz: 18% against 11%) and a little less from 2 to 4 kHz (18% against 24%), and its click
  dies sooner (30 dB down after 19 ms against 28 ms).

## What was tried, and the picks

Four of each: for the move, close, round (deeper and softer), crisp (more click) and settle (close plus a tiny second
touch); for the capture, close, warm (less bite), tight (the landing after 120 ms) and quick (two contacts 55 ms
apart). Kept: **close** as A for both, because Eric asked for "super similar", and the gentlest variation as B (**round**
and **warm**), in case the close one sounds hard. Crisp and settle measure almost the same as close; tight and quick move
away from today's shape.

**The pick: A for both.** One honest limit: these were chosen by measurement, not by ear. Nobody has listened to
them yet, and numbers this close can still sound synthetic: a real knock has a roughness a few clean resonances
don't. Eric's ear decides; if they sound too clean or "electronic", the next try adds more, denser resonances and a
rougher contact, which is a small change to the script.
