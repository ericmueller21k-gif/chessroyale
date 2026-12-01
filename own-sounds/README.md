# Our own move and capture sounds (Dec 1, 2026): third try

Eric, Dec 1: "try to make our own sounds... just two of the sounds, the move sound and the capture sound, and then pair it
next to the current ones we have, and I'll see if it's acceptable."

Eric on the first try: "ours sound like they're just like muted a bit... the other ones just sound crisper... there's no
issue with the sound or like the style." The second try added the crispness.

Eric on the second try: "I think the move is fine", but today's has "a slight little noise behind it that just makes it
sound like a more authentic move... some texture"; "the second part of the capture sound is still really muted where
theirs isn't"; and "the 1-2 sort of like beat doesn't seem to match... I wanted to match the exact rhythm."
**This third try answers those three** (see "The third try" below).

**Eric's pick (Dec 1): A for both.** "Yep, you got it now. Do letter A over B. A is the way to go." So
`ours-move-a.mp3` and `ours-capture-a.mp3` are the ones to wire in as the default move and capture sounds (a later PR:
nothing in the game has changed yet).

**To listen:** open `listen.html` (seven tap-to-play buttons), or play `compare.mp3` (about 5 seconds): today's move, ours
A, ours B, a pause, today's capture, ours A, ours B, half a second between each.

| File | What it is |
| --- | --- |
| `current-move.mp3`, `current-capture.mp3` | Today's defaults (PyChess, GPL-3.0), byte-for-byte copies. For comparison only. |
| `ours-move-a.mp3` | **Closest match.** The crisp knock, plus a tiny re-touch 3 ms later and a faint rough ring behind it for 20 ms (the texture). |
| `ours-move-b.mp3` | **More texture.** The same, the texture 4 dB louder. |
| `ours-capture-a.mp3` | **Higher.** The rebuilt capture with the click 0.75 of a semitone up and the landing 1.5 semitones up (twice the click's), and the landing's deepest notes cut back. |
| `ours-capture-b.mp3` | **Higher again.** The same, the click 1.5 semitones up and the landing 3. |
| `compare.mp3`, `listen.html` | The side-by-sides. They hold PyChess audio, so they are for listening only: never shipped. |
| `make-sounds.py` | The script that made ours: `python3 own-sounds/make-sounds.py` (numpy and ffmpeg). `--all` also writes every candidate, the first try's among them. |

No game code changed. The four `ours-` files are the same format and the same size in bytes as today's (mono, 44.1 kHz,
96 kbit/s mp3; 1,298 and 3,806 bytes), so the one Eric likes can replace `move.mp3` or `capture.mp3` in a later PR.

## The third try: texture, the landing, the rhythm

Today's two sounds were measured again in 1 ms steps, by frequency band. Three things showed that ours lacked:

- **Texture.** After the hit, today's move does not die away cleanly: its wood keeps ringing, roughly, about 25 dB
  under the hit, for a further 20 ms, and the piece touches a second time 3 ms after the first. The capture does the
  same for about 45 ms after each of its two parts. Ours now has both: a re-touch, and the same resonances kept faintly
  ringing by a stream of tiny random touches, then let go.
- **The muted landing.** At the capture's second part, today's 500 to 2,000 Hz is only about 6 dB under its low thump.
  Ours was 20 dB under: a dull thud. The landing now has eleven resonances from 95 to 1,560 Hz, a quicker contact and
  a little snap.
- **The rhythm.** Today's capture is not two contacts but six: the click, a re-touch 6 ms later, the landing 151.5 ms
  after the click, and three more touches 3, 11 and 17 ms after that. Ours had the click, the landing (3 ms late) and
  one settle. Ours now has the same six at the same times.

Loudness in 5 ms steps (dB), today's capture against ours A:

| ms | 0 | 5 | 10 | 15 | 20 | 30 | 40 | ... | 155 | 160 | 165 | 170 | 175 | 185 | 195 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Today's | −17 | −15 | −23 | −31 | −37 | −41 | −42 | silence | −23 | −30 | −34 | −37 | −41 | −43 | −44 |
| Ours A | −17 | −16 | −21 | −31 | −35 | −41 | −40 | silence | −23 | −25 | −30 | −33 | −37 | −42 | −46 |
| Second try | −14 | −19 | −29 | −37 | −41 | −51 | −60 | silence | −25 | −25 | −30 | −38 | −43 | −49 | −58 |

And the landing's 500 to 2,000 Hz at its loudest 5 ms: today's −30, ours A −29, the second try −45.

Still different: ours A's landing holds a few dB louder than today's from 160 to 175 ms, and it has more body from 200
to 500 Hz (25% of the energy against 11%).

## Why the first try sounded muted, and the fix (the second try)

The first try matched today's length, loudness and main resonances, and the table it was judged by rounded to whole
percents of energy, which hid the cause: **the first try had almost nothing above 3 kHz.** Today's knocks carry only a
little up there (a percent or two of the energy), but it is what the ear hears as crisp. Measured in decibels against
each sound's total:

| | 2-3 kHz | 3-4 kHz | 4-6 kHz | 6-9 kHz | 9-16 kHz | Peak above average (crest) |
| --- | --- | --- | --- | --- | --- | --- |
| Today's move | −24 | −33 | −39 | −39 | −46 | 17.4 dB |
| First try (muted) | −31 | −49 | −67 | −69 | −75 | 15.1 dB |
| **Ours move A** (third try) | −22 | −30 | −34 | −37 | −40 | 16.2 dB |
| Today's capture | −8 | −11 | −17 | −29 | −38 | 23.3 dB |
| First try (muted) | −9 | −14 | −31 | −48 | −57 | 25.0 dB |
| **Ours capture A** (third try) | −10 | −10 | −14 | −27 | −32 | 25.3 dB |

Three changes in the second try, all in the script:

- **A snap at each contact:** a burst of hiss a millisecond or two long, shaped across 2.5 to 16 kHz, on top of the
  resonances. This is the crispness.
- **The move's resonances die faster** (about 2 ms, were 3), so the same loudness sits in a sharper hit (the peak is
  1.4 dB higher, within 1 dB of today's).
- **The capture's click reaches higher** (one more resonance at 3.5 kHz, and the one at 3 kHz louder).

## How ours are made

All in code, from nothing: no samples and no recordings. One contact is a very short push (a smooth bump under a
millisecond long, plus a pinch of noise) that rings a handful of damped resonances (sines that die away, the high ones
in about 2 ms, the low ones in about 10 ms), with the snap on top and the texture behind.

- **Move:** a contact through nine resonances between 225 and 1,200 Hz (most of the energy from 660 to 1,080 Hz), a
  quieter re-touch 3 ms later, and 20 ms of texture.
- **Capture:** a hard click (ten resonances up to 3.5 kHz, strongest around 1.9 to 2 kHz) and its re-touch, then
  151.5 ms later the landing (strongest at 332 Hz, 14 dB under the click) and its three re-touches, with texture
  after both parts.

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
| `ours-move-a.mp3` | 42 | -31.3 | -5.2 | 0.8 | 5 / 11 / 21 | 839 | 0 / 7 / 66 / 26 / 1 / 0 |
| `ours-move-b.mp3` | 42 | -31.3 | -5.2 | 0.8 | 5 / 12 / 23 | 843 | 0 / 7 / 65 / 27 / 1 / 0 |
| `current-capture.mp3` | 239 | -29.4 | -5.6 | 1.0 | 4 / 12 / 28 | 1765 | 2 / 11 / 9 / 51 / 24 / 2 |
| `ours-capture-a.mp3` | 239 | -29.4 | -3.2 | 1.4 | 4 / 14 / 30 | 1601 | 2 / 20 / 17 / 41 / 17 / 4 |
| `ours-capture-b.mp3` | 239 | -29.3 | -3.6 | 1.3 | 4 / 12 / 24 | 1653 | 2 / 20 / 15 / 36 / 24 / 4 |

Length and loudness match today's (42 and 239 ms; −31.3 and −29.4 LUFS), so neither would sound louder or quieter in
the game. With the texture, ours now die away as slowly as today's (30 dB down after 21 and 30 ms; today's 19 and 28).

## The picks

Eric on the third try: "Yep, that sounds good", with one note: the capture is "the slightest bit too high pitch".
So the move stays as it was (A the closest match, B with more texture), and the capture now comes two ways, both the
third try's closest match with only the click lowered (the landing already sits on today's notes): **A** one semitone
lower, **B** two. The third try's own capture is still in the script as `capture-match` (`--all` writes it).

Eric on the lowered capture: "it's just still that second knocking sound... a bit too muted still... I wish we could
make it sound closer to the original" (the second of the capture's two sounds: the landing). Measured from the moment
it hits, in 2 ms steps (dB; "ring" is 500 to 2,000 Hz):

| | 0 | 2 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Today's, all | −31 | −23 | −22 | −27 | −33 | −34 | −33 | −33 | −37 | −38 |
| Ours now, all | −25 | −21 | −23 | −27 | −31 | −33 | −28 | −33 | −35 | −33 |
| Today's, ring | −38 | −29 | −29 | −38 | −35 | −37 | −38 | −36 | −39 | −49 |
| Ours now, ring | −29 | −26 | −27 | −34 | −32 | −34 | −48 | −39 | −38 | −40 |

What was wrong: in today's landing the low thump is over in about 2 ms, and what the ear follows for the next 10 ms is
the wood ringing around 650 to 850 Hz. Ours had it backwards: the lows rang on for 8 ms and the ring died first, which
is a dull thud. The landing is now remade that way round (fifteen resonances from 63 to 1,800 Hz, the lows very
short), with the light brush today's has 1.5 ms before the hit, and the re-touch after it quieter.

Eric on the rebuilt landing: "it's too deep... drop the first part of the capture sound... make it slightly higher
pitched, and then whatever you do for that, make the second part times 2 of that. It's like the second part's even way
too low." Done as asked, in two strengths: **A** raises the click 0.75 of a semitone and the landing 1.5; **B** raises
them 1.5 and 3. Measuring also found a cause of "way too low": the rebuilt landing had a sub-bass thump near 95 Hz as
loud as its main note (today's is 11 dB under it). That is cut back to today's level in both.

**The picks: move A, capture A** (B if A is still too deep). Chosen by measurement, not by ear: Eric's ear decides.
The game also plays its sounds through a 6 kHz low-pass, which takes the very top off today's and ours alike.
