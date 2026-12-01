# Our own move and capture sounds (Dec 1, 2026): second try

Eric, Dec 1: "try to make our own sounds... just two of the sounds, the move sound and the capture sound, and then pair it
next to the current ones we have, and I'll see if it's acceptable."

Eric on the first try: "ours sound like they're just like muted a bit... the other ones just sound crisper... there's no
issue with the sound or like the style." **This second try fixes that**: the same knocks, with the crispness added.

**To listen:** open `listen.html` (seven tap-to-play buttons), or play `compare.mp3` (about 5 seconds): today's move, ours
A, ours B, a pause, today's capture, ours A, ours B, half a second between each.

| File | What it is |
| --- | --- |
| `current-move.mp3`, `current-capture.mp3` | Today's defaults (PyChess, GPL-3.0), byte-for-byte copies. For comparison only. |
| `ours-move-a.mp3` | **Crisp, like today's.** The knock with today's amount of snap in the highs. |
| `ours-move-b.mp3` | **Crisper still.** The same knock, the snap 4 dB louder. |
| `ours-capture-a.mp3` | **Crisp, like today's.** A bright click, a beat (153 ms), then the soft landing on the board. |
| `ours-capture-b.mp3` | **Crisper still.** The same, the snap 4 dB louder. |
| `compare.mp3`, `listen.html` | The side-by-sides. They hold PyChess audio, so they are for listening only: never shipped. |
| `make-sounds.py` | The script that made ours: `python3 own-sounds/make-sounds.py` (numpy and ffmpeg). `--all` also writes every candidate, the first try's among them. |

No game code changed. The four `ours-` files are the same format and the same size in bytes as today's (mono, 44.1 kHz,
96 kbit/s mp3; 1,298 and 3,806 bytes), so the one Eric likes can replace `move.mp3` or `capture.mp3` in a later PR.

## Why the first try sounded muted, and the fix

The first try matched today's length, loudness and main resonances, and the table it was judged by rounded to whole
percents of energy, which hid the cause: **the first try had almost nothing above 3 kHz.** Today's knocks carry only a
little up there (a percent or two of the energy), but it is what the ear hears as crisp. Measured in decibels against
each sound's total:

| | 2-3 kHz | 3-4 kHz | 4-6 kHz | 6-9 kHz | 9-16 kHz | Peak above average (crest) |
| --- | --- | --- | --- | --- | --- | --- |
| Today's move | −24 | −33 | −39 | −39 | −46 | 17.4 dB |
| First try (muted) | −31 | −49 | −67 | −69 | −75 | 15.1 dB |
| **Ours move A** | −22 | −31 | −34 | −37 | −40 | 16.6 dB |
| Ours move B | −19 | −27 | −29 | −34 | −36 | 16.5 dB |
| Today's capture | −8 | −11 | −17 | −29 | −38 | 23.3 dB |
| First try (muted) | −9 | −14 | −31 | −48 | −57 | 25.0 dB |
| **Ours capture A** | −10 | −10 | −14 | −26 | −31 | 26.1 dB |
| Ours capture B | −10 | −10 | −10 | −23 | −28 | 25.7 dB |

Three changes, all in the script:

- **A snap at each contact:** a burst of hiss a millisecond or two long, shaped across 2.5 to 16 kHz, on top of the
  resonances. This is the crispness.
- **The move's resonances die faster** (about 2 ms, were 3), so the same loudness sits in a sharper hit (the peak is
  1.4 dB higher, within 1 dB of today's).
- **The capture's click reaches higher** (one more resonance at 3.5 kHz, and the one at 3 kHz louder).

## How ours are made

All in code, from nothing: no samples and no recordings. One contact is a very short push (a smooth bump under a
millisecond long, plus a pinch of noise) that rings a handful of damped resonances (sines that die away, the high ones
in about 2 ms, the low ones in about 10 ms), with the snap on top.

- **Move:** one contact through nine resonances between 225 and 1,200 Hz, most of the energy from 660 to 1,080 Hz.
- **Capture:** a hard click (ten resonances up to 3.5 kHz, strongest around 1.9 to 2 kHz), then 153 ms later a quiet,
  low landing (strongest at 335 Hz, 15 dB under the click), and 13 ms after that a still quieter settle.

Today's files were **measured only**: length, loudness, attack, decay, the main resonances and how the energy splits
across the spectrum. The targets are plain numbers in the script. None of PyChess's audio is in ours: nothing copied,
resampled, filtered or layered.

## The other numbers against today's

Measured on the decoded mp3s. Loudness is K-weighted energy (the LUFS weighting) over one 400 ms block: the files are
far shorter than the 400 ms a LUFS meter needs, so this is the like-for-like version of it. "Attack" is from 10% of
the peak to the peak. "Falls" is how long after its loudest point the sound is 10, 20 and 30 dB quieter.

| file | ms | LUFS (400 ms block) | peak dBFS | attack ms | falls 10 / 20 / 30 dB after (ms) | centroid Hz | energy % in 0-200, 200-500, 500-1000, 1000-2000, 2000-4000, 4000-22050 Hz |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `current-move.mp3` | 42 | -31.3 | -3.9 | 0.7 | 4 / 7 / 19 | 837 | 1 / 3 / 68 / 27 / 0 / 0 |
| `ours-move-a.mp3` | 42 | -31.3 | -4.8 | 0.8 | 3 / 7 / 12 | 858 | 0 / 6 / 65 / 28 / 1 / 0 |
| `ours-move-b.mp3` | 42 | -31.3 | -4.9 | 0.9 | 3 / 7 / 12 | 876 | 0 / 6 / 65 / 27 / 2 / 0 |
| `current-capture.mp3` | 239 | -29.4 | -5.6 | 1.0 | 4 / 12 / 28 | 1765 | 2 / 11 / 9 / 51 / 24 / 2 |
| `ours-capture-a.mp3` | 239 | -29.4 | -2.7 | 1.3 | 4 / 9 / 19 | 1674 | 3 / 19 / 11 / 43 / 20 / 5 |
| `ours-capture-b.mp3` | 239 | -29.2 | -3.0 | 1.3 | 4 / 8 / 18 | 1897 | 3 / 18 / 10 / 39 / 21 / 10 |

Length and loudness match today's (42 and 239 ms; −31.3 and −29.4 LUFS), so neither would sound louder or quieter in
the game. Still different: ours end a little sooner (30 dB down after 12 and 19 ms; today's 19 and 28 ms), and the
capture has a bit more body from 200 to 500 Hz (19% against 11%).

## The picks

**A for both**: it puts back what was missing, to today's level (a few dB over, on purpose, so it can't land muted
again). B is there in case A is still not crisp enough. Both were chosen by measurement, not by ear: Eric's ear decides.
The game also plays its sounds through a 6 kHz low-pass, which takes the very top off today's and ours alike.
