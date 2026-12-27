"""Song AT (Eric, Dec 27): a sneaky cartoon-funk strut on my own notes, in the style of his: a loop of 2:44. Every
sample is computed (synth.py); nothing in it is recorded. What it is for is his to say.

The brief was another assistant's write-up of a track ("a minimalist 16-Bit Sneaky Cartoon-Funk / Acid-Jazz
Breakbeat track built around a bone-dry, ultra-syncopated percussion and bass pocket ... What makes this track stand
out is its restraint and negative space"), with a plan giving it note by note, and Eric's own line: "Ignore the time
stamps here, just make the song about 2:30-2:45 long a little longer is fine too". I took it for someone else's
track without asking and began this. It is his own ("It's from my track ... it deconstructed it"): song_au.py is his
track as the plan writes it. He asked to have this one too ("I want both version"), so it stays as what it is: the
same style with nothing of the plan's notes in it.

What it took and what it did not:
  - Taken: the means. A brisk swung strut (140, the off 16ths late: 58%); a dry mix with air in it (no pad, no echo,
    no hall; short notes; rests); a dry kit (kick, a snare with a rim's crack on 2 and 4 and quiet ghost taps, tight
    hats, wood block, cowbell); a rubbery muted FM bass; a woody FM marimba and a kalimba; clavinet stabs; a nasal
    voice that swoops up; and the order of things (the kit alone, bass and wood, a tune, a scampering run, bass and
    kit alone, a chorus of stabs, swoops and a last stab).
  - Not taken: anything it plays. Not its key (this is G minor with its blue note, D flat, and the Dorian E), its
    chords (here G minor 7 with a turn to C9, and a chorus that rocks between E flat 9 and D7 sharp 9), its bass
    line, its tunes, its run's notes, its stabs or its swoops' notes: the plan's note lists were not used. All of
    that is written here from scratch.
And it is not that track's one minute three times: three passes of 32 bars that differ. The first has tune A; the
second a second tune (B, low, answered by the kalimba), a run that tumbles down, another bass break and marimba licks
between the stabs; the third tune A again with stabs and the kalimba joining, and the licks an octave up.

  0:00  the kit alone                          0:55 / 1:49  the kit (wood block and cowbell talking; a bass pickup)
  0:03  the bass and the wood                  0:58 / 1:53  (clavinet scratches; a kalimba figure)
  0:17  tune A on the marimba                  1:12  tune B, the kalimba answering / 2:06  tune A, stabs under it
  0:31  the run, up, over a held D             1:25  the run, down / 2:20  up, the kalimba joining
  0:38  the bass and the kit alone             1:32 / 2:27  another break / the first again
  0:44  the stabs: E flat 9 and D7 sharp 9     1:39 / 2:34  marimba licks between them (2:34: and the kalimba)
  0:51  two swoops, wood block, a last stab    1:46 / 2:41  and the snare's pickup into the next pass (or the top)
  python3 song_at.py <out.wav>
"""
import sys

import numpy as np

from song_r import beats, notes
from synth import SR, Mix, n, write_wav

PASS = 32  # bars in a pass
BARS = 3 * PASS
BEATS = 4 * BARS
SECS = 164.025  # 2:44; its length in samples (7,873,200) has only small factors, which keeps the mix's transforms quick
BPM = 60 * BEATS / SECS  # 140.47
S = 60 / BPM  # a beat's seconds
SWING = 0.58  # where in each 8th its second 16th lands (0.5: straight)


def sw(b: float) -> float:
    """A beat's place once swung."""
    e = 2 * b
    whole = np.floor(e + 1e-9)
    frac = e - whole
    return float(whole + (frac * 2 * SWING if frac < 0.5 else SWING + (frac - 0.5) * 2 * (1 - SWING))) / 2


# ---- the sections of a pass (bars) ----
POCKET, VAMP, HOOK, RUN, BREAK, STABS, SWOOP = 0, 2, 10, 18, 22, 26, 30
MARKS = [("kit", 0, 2), ("vamp", 2, 10), ("tuneA", 10, 18), ("run", 18, 22), ("break", 22, 26), ("stabs", 26, 30), ("swoop", 30, 32),
         ("vamp2", 34, 42), ("tuneB", 42, 50), ("stabs2", 58, 62), ("tuneA3", 74, 82), ("stabs3", 90, 94)]  # for measuring

# ---- the kit: two bars that take turns (16ths) ----
KIT = ({"kick": (0, 7, 10), "snare": (4, 12), "ghost": (9, 15), "hat": (0, 2, 3, 4, 6, 8, 10, 11, 12, 14)},
       {"kick": (0, 3, 10), "snare": (4, 12), "ghost": (7, 13), "hat": (0, 2, 4, 6, 7, 8, 10, 12, 14, 15)})

# ---- the bass: (16th, 16ths long, note); G2 is 43 ----
BASS_A = ((0, 2, 43), (3, 1, 43), (6, 1, 41), (7, 1, 42), (8, 2, 43), (11, 1, 46), (12, 2, 48), (14, 1, 49))
BASS_B = ((0, 2, 50), (6, 2, 48), (8, 1, 46), (10, 2, 43), (13, 1, 41), (14, 2, 42))
BASS_C_A = ((0, 2, 48), (3, 1, 48), (6, 1, 46), (7, 1, 47), (8, 2, 48), (11, 1, 52), (12, 2, 55), (14, 1, 54))  # on C9
BASS_C_B = ((0, 2, 55), (6, 2, 52), (8, 1, 50), (10, 2, 48), (13, 1, 45), (14, 2, 42))
BASS_TURN = ((0, 2, 50), (3, 1, 50), (6, 2, 48), (8, 2, 45), (11, 1, 44), (12, 1, 45), (14, 2, 42))  # on D7
BASS_HELD = ((0, 2, 50), (4, 1, 38), (6, 1, 50), (8, 2, 50), (12, 1, 38), (14, 1, 50))  # under the run: D
BASS_EB = ((0, 2, 39), (3, 1, 51), (6, 2, 46), (10, 1, 49), (11, 1, 51), (14, 2, 46))
BASS_D = ((0, 2, 38), (3, 1, 50), (6, 2, 45), (10, 1, 48), (11, 1, 50), (14, 2, 45))
# The breaks (the bass and the kit alone): two of them; a note of 100 or more is that note less 100, popped.
BREAKS = ((((0, 2, 43), (3, 1, 155), (4, 1, 43), (6, 2, 41), (8, 1, 43), (10, 1, 46), (11, 1, 48), (12, 2, 49), (14, 2, 50)),
           ((0, 2, 43), (3, 1, 155), (6, 1, 153), (7, 1, 155), (8, 2, 50), (11, 1, 48), (12, 1, 46), (13, 1, 43), (14, 2, 41)),
           ((0, 2, 43), (3, 1, 155), (4, 1, 43), (6, 2, 41), (8, 1, 43), (9, 1, 143), (10, 1, 46), (11, 1, 48), (12, 1, 49), (13, 1, 155), (14, 2, 50)),
           ((0, 4, 43), (4, 4, 45), (8, 4, 46), (12, 2, 48), (14, 2, 50))),
          (((0, 1, 43), (2, 1, 43), (3, 1, 46), (6, 2, 48), (8, 1, 49), (9, 1, 48), (10, 2, 46), (13, 1, 155), (14, 2, 43)),
           ((0, 2, 41), (3, 1, 153), (4, 1, 41), (6, 1, 43), (7, 1, 46), (8, 2, 48), (11, 1, 50), (12, 1, 53), (13, 1, 155), (14, 2, 50)),
           ((0, 1, 43), (2, 1, 43), (3, 1, 46), (6, 2, 48), (8, 1, 49), (9, 1, 50), (10, 2, 53), (13, 1, 155), (14, 1, 53), (15, 1, 50)),
           ((0, 4, 43), (4, 4, 45), (8, 4, 46), (12, 2, 48), (14, 2, 50))))

# ---- the tunes (the marimba's; every note short) ----
TUNE_A = ("D5:.5 -:.5 G5:.25 F5:.25 D5:.5 -:.5 Bb4:.25 C5:.25 Db5:.25 D5:.75 | -:.5 F5:.5 D5:.25 C5:.25 Bb4:.5 G4:.5 -:1.5 | "
          "D5:.5 -:.5 G5:.25 F5:.25 D5:.5 -:.5 F5:.25 G5:.25 A5:.25 Bb5:.75 | -:.5 A5:.5 G5:.25 F5:.25 D5:.5 E5:.5 -:1.5 | "
          "E5:.5 -:.5 G5:.25 E5:.25 D5:.5 -:.5 Bb4:.25 C5:.25 D5:.25 E5:.75 | -:.5 G5:.5 E5:.25 D5:.25 C5:.5 Bb4:.5 -:1.5 | "
          "D5:.25 Db5:.25 C5:.25 Bb4:.25 G4:.5 -:.5 Bb4:.25 C5:.25 Db5:.25 D5:.25 F5:.5 -:.5 | G5:.5 -:.5 F#5:.5 -:.5 D5:.25 C5:.25 A4:.5 -:1")
TUNE_B = ("-:1 G4:.25 Bb4:.25 C5:.5 -:.5 Db5:.25 C5:.25 Bb4:.5 -:.5 | G4:.5 -:1 F4:.25 G4:.25 Bb4:.5 G4:.5 -:1 | "
          "-:1 G4:.25 Bb4:.25 C5:.5 -:.5 Db5:.25 D5:.25 F5:.5 -:.5 | G5:.5 -:1 F5:.25 D5:.25 C5:.5 Bb4:.5 -:1 | "
          "-:1 E4:.25 G4:.25 Bb4:.5 -:.5 D5:.25 C5:.25 Bb4:.5 -:.5 | G4:.5 -:1 E5:.25 D5:.25 C5:.5 E5:.5 -:1 | "
          "G5:.25 -:.25 G5:.25 -:.25 F5:.5 D5:.5 Db5:.25 C5:.25 Bb4:.5 G4:.5 -:.5 | A4:.5 C5:.5 F#5:.5 -:.5 F5:.25 -:.25 D5:.5 -:1")
ANSWERS_B = ((3.5, "D6:.25 G6:.25"), (7, "F6:.25 D6:.25"), (11.5, "D6:.25 G6:.25"), (15, "Bb6:.25 G6:.25"), (19.5, "E6:.25 G6:.25"), (23, "D6:.25 C6:.25"))  # the kalimba, in tune B's rests
RUN_UP = ("G4:.5 A4:.5 Bb4:.5 A4:.5 Bb4:.5 C5:.5 Db5:.5 C5:.5 | Db5:.5 D5:.5 E5:.5 D5:.5 E5:.5 F5:.5 F#5:.5 F5:.5 | "
          "F#5:.5 G5:.5 A5:.5 G5:.5 A5:.5 Bb5:.5 C6:.5 Bb5:.5 | C6:.25 Db6:.25 D6:.5 -:.5 D5:.5 -:2")
RUN_DOWN = ("D6:.5 C6:.5 Bb5:.5 C6:.5 Bb5:.5 A5:.5 G5:.5 A5:.5 | G5:.5 F5:.5 E5:.5 F5:.5 E5:.5 D5:.5 Db5:.5 D5:.5 | "
            "Db5:.5 C5:.5 Bb4:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 A4:.5 | G4:.25 F#4:.25 G4:.5 -:.5 D5:.5 -:2")
FIGURE = "-:2.5 D6:.25 F6:.25 G6:.5 -:.5 | -:1.5 F6:.25 D6:.25 Bb5:.5 -:1.5"  # the kalimba's, over the third pass's vamp
for _text, _beats in ((TUNE_A, 32), (TUNE_B, 32), (RUN_UP, 16), (RUN_DOWN, 16), (FIGURE, 8)):
    assert beats(_text) == _beats, (_text[:24], beats(_text))

# ---- the chords (the clavinet's three notes each) ----
GM7, C9, EB9, D7, GM9 = (70, 74, 77), (70, 74, 76), (67, 73, 77), (66, 72, 77), (70, 74, 81)
STAB_AT = (0, 3, 6, 11, 14)  # the chorus's stabs (16ths)
LICKS = ("G5:.25 F5:.25 Db5:.5", "F#5:.25 F5:.25 D5:.5")  # the marimba between them: on E flat 9, on D7


def render() -> np.ndarray:
    """The song (stereo, at the mix's own level)."""
    x = Mix(SECS, BEATS, os=2, seed=1227)
    sr = x.sr
    rng = np.random.default_rng(1227)
    tau = 2 * np.pi

    def put(bus, b, w, pan=0.0):
        x.put(bus, sw(b), w, pan)

    def tail(k, secs=0.004):
        return np.minimum(1, (k - 1 - np.arange(k)) / (secs * sr))

    def hiss(k, rate, hp=0.0):
        hold = max(1, int(sr / rate))
        r = rng.uniform(-1, 1, k // hold + 2)
        if hp:
            r = r[1:] - hp * r[:-1]
        return np.repeat(r, hold)[:k]

    # ---- the kit (dry) ----
    def kick(b, vol=0.5):
        k = int(0.2 * sr)
        t = np.arange(k) / sr
        w = np.sin(tau * np.cumsum(58 + 125 * np.exp(-t / 0.017)) / sr) * np.exp(-t / 0.08) + 0.2 * hiss(k, 6000) * np.exp(-t / 0.0025)
        put("kick", b, np.tanh(1.8 * w) * tail(k) * vol)

    def snare(b, vol=0.3, ghost=False):
        """The snare with a rim's crack on it; `ghost`: a quiet tap, no crack."""
        k = int((0.07 if ghost else 0.16) * sr)
        t = np.arange(k) / sr
        w = 0.6 * np.sin(tau * np.cumsum(195 + 70 * np.exp(-t / 0.01)) / sr) * np.exp(-t / 0.03) + hiss(k, 9000, 0.5) * np.exp(-t / (0.02 if ghost else 0.05))
        if not ghost:
            w += 0.9 * (np.sin(tau * 1750 * t) + 0.6 * np.sin(tau * 1130 * t + 1)) * np.exp(-t / 0.008)
        put("snare", b, w * tail(k) * vol * (0.25 if ghost else 1.0), 0.05)

    def hat(b, vol=0.1, open_=False):
        k = int((0.16 if open_ else 0.05) * sr)
        t = np.arange(k) / sr
        put("hat", b, hiss(k, 15000, 0.95) * np.exp(-t / (0.06 if open_ else 0.014)) * tail(k) * vol, 0.3)

    def block(b, hi=True, vol=0.12, pan=-0.4):
        k = int(0.07 * sr)
        t = np.arange(k) / sr
        f = 1250 if hi else 880
        put("wood", b, (np.sin(tau * f * t) + 0.4 * np.sin(tau * 2.4 * f * t + 1)) * np.exp(-t / 0.014) * np.minimum(1, t / 0.0005) * tail(k) * vol, pan)

    def cowbell(b, vol=0.07, pan=0.4):
        k = int(0.16 * sr)
        t = np.arange(k) / sr
        put("wood", b, (np.tanh(3 * np.sin(tau * 587 * t)) + np.tanh(3 * np.sin(tau * 845 * t))) * np.exp(-t / 0.045) * np.minimum(1, t / 0.0005) * tail(k) * vol, pan)

    def tom(b, m, vol=0.3):
        k = int(0.16 * sr)
        t = np.arange(k) / sr
        put("snare", b, np.sin(tau * np.cumsum(x.hz(m) * (1 + 0.5 * np.exp(-t / 0.02))) / sr) * np.exp(-t / 0.06) * tail(k) * vol, 0.3 if m > 48 else -0.3)

    def kit(b, which, kicks=True, ghosts=True, vol=1.0):
        """A bar of the pocket."""
        pat = KIT[which]
        for i in pat["kick"] if kicks else ():
            kick(b + i / 4, (0.5 if i == 0 else 0.42) * vol)
        for i in pat["snare"]:
            snare(b + i / 4, 0.3 * vol)
        for i in pat["ghost"] if ghosts else ():
            snare(b + i / 4, 0.3 * vol * rng.uniform(0.8, 1.1), ghost=True)
        for i in pat["hat"]:
            hat(b + i / 4, (0.1 if i % 2 == 0 else 0.065) * vol * rng.uniform(0.9, 1.1))

    # ---- the bass: FM, rubbery and muted ----
    def bass(b, steps, m, vol=0.3):
        """A note of the bass, `steps` 16ths long (it stops short of the next). 100 and over: popped."""
        pop, m = m >= 100, m % 100
        d = max(0.07, (sw(b + steps / 4) - sw(b)) * S * (0.72 if steps > 1 else 0.85))
        k = int((d + 0.03) * sr)
        t = np.arange(k) / sr
        ph = tau * x.hz(m) * t
        push = (4.2 if pop else 2.3) * np.exp(-t / (0.028 if pop else 0.045)) + 0.3
        w = np.sin(ph + push * np.sin((2 if pop else 1) * ph)) + 0.5 * np.sin(ph)
        if pop:
            w += 0.5 * hiss(k, 7000, 0.6) * np.exp(-t / 0.003)
        amp = (0.3 + 0.7 * np.exp(-t / 0.07)) * np.minimum(1, t / 0.002) * np.clip((d + 0.025 - t) / 0.025, 0, 1)
        put("bass", b, np.tanh(1.3 * w) * amp * vol * (0.85 if pop else 1.0))

    def line(b, pattern, vol=0.3):
        for i, steps, m in pattern:
            bass(b + i / 4, steps, m, vol)

    # ---- the wood: an FM marimba, a kalimba ----
    struck = {}

    def marimba(b, m, vol=0.12, pan=-0.15):
        """A marimba's bar: its note and the one two octaves over it (a bar is tuned so), a hard mallet's knock; quick to die."""
        if ("m", m) not in struck:
            k = int(0.7 * sr)
            t = np.arange(k) / sr
            f = x.hz(m)
            w = np.sin(tau * f * t + 1.4 * np.exp(-t / 0.018) * np.sin(tau * 4 * f * t)) * np.exp(-t / (0.14 * (523 / f) ** 0.35))
            w += 0.22 * np.sin(tau * 9.9 * f * t) * np.exp(-t / 0.01) * (9.9 * f < 0.45 * SR)
            struck[("m", m)] = (w + 0.25 * hiss(k, 5000, 0.3) * np.exp(-t / 0.002)) * np.minimum(1, t / 0.0006) * tail(k)
        put("marimba", b, struck[("m", m)] * vol, pan)

    def kalimba(b, m, vol=0.09, pan=0.35):
        """A kalimba's tine: its note, an overtone far up and off the note, the thumbnail's pluck; it rings a little longer."""
        if ("k", m) not in struck:
            k = int(0.9 * sr)
            t = np.arange(k) / sr
            f = x.hz(m)
            w = np.sin(tau * f * t + 0.5 * np.exp(-t / 0.05) * np.sin(tau * 5.4 * f * t)) * np.exp(-t / (0.26 * (523 / f) ** 0.3))
            w += 0.15 * np.sin(tau * 6.27 * f * t) * np.exp(-t / 0.04) * (6.27 * f < 0.45 * SR)
            struck[("k", m)] = (w + 0.3 * hiss(k, 8000, 0.5) * np.exp(-t / 0.0015)) * np.minimum(1, t / 0.0005) * tail(k)
        put("kalimba", b, struck[("k", m)] * vol, pan)

    def play(start, text, voice, up=0, **kw):
        for b, _, m in notes(start, text):
            voice(b, m + up, **kw)

    # ---- the clavinet, the swoop ----
    def clav(b, ms, vol=0.07, gate=0.085, pan=0.2):
        """A stab: each note a narrow pulse (a plucked, nasal string), brightest near 1500 Hz, cut off short."""
        k = int((gate + 0.03) * sr)
        t = np.arange(k) / sr
        w = np.zeros(k)
        for m in ms:
            f = x.hz(m)
            for h in range(1, int(6000 / f) + 1):
                w += np.sin(np.pi * h * 0.2) / h * (0.5 + np.exp(-0.5 * (np.log2(h * f / 1500) / 0.8) ** 2)) * np.sin(tau * h * f * t + 0.4 * h) * np.exp(-t * h / 0.9)
        amp = (0.55 + 0.45 * np.exp(-t / 0.03)) * np.minimum(1, t / 0.001) * np.clip((gate + 0.02 - t) / 0.02, 0, 1)
        put("clav", b, (w + 0.4 * hiss(k, 8000, 0.6) * np.exp(-t / 0.002)) * amp * vol, pan)

    def swoop(b, low, high, vol=0.1, pan=-0.1):
        """The cheeky voice: it slides up from `low` to `high` in under a fifth of a second and wobbles there; nasal, its
        mouth opening from "oo" to "ee" as it rises."""
        rise, k = 0.18, int(0.52 * sr)
        t = np.arange(k) / sr
        u = np.clip(t / rise, 0, 1)
        u = u * u * (3 - 2 * u)
        f = x.hz(low + (high - low) * u + 0.35 * np.clip((t - rise) / 0.08, 0, 1) * np.sin(tau * 6.5 * (t - rise)))
        ph = tau * np.cumsum(f) / sr
        mouth = 850 + 1450 * u
        w = np.zeros(k)
        for h in range(1, 12):
            fh = h * f
            w += (0.35 * np.exp(-0.5 * ((fh - 420) / 220) ** 2) + np.exp(-0.5 * ((fh - mouth) / (0.14 * mouth + 90)) ** 2) + 0.05) / np.sqrt(h) * np.sin(h * ph)
        put("swoop", b, w / np.sqrt(np.mean(w**2)) * np.minimum(1, t / 0.012) * np.clip((0.5 - t) / 0.06, 0, 1) * (0.6 + 0.4 * u) * vol, pan)

    # ---- three passes ----
    for p in range(3):
        top = 4 * PASS * p
        bar = lambda i: top + 4 * i  # a bar's first beat
        # The kit: the pocket all the way, but for the run (a tighter pulse) and the last two bars.
        for i in range(PASS):
            b = bar(i)
            if RUN <= i < BREAK:
                kick(b, 0.5), kick(b + 2, 0.45)
                for s in (2, 6, 10, 14):
                    block(b + s / 4, hi=False, vol=0.1, pan=0.0)
                for s in range(16) if i >= RUN + 2 else range(0, 16, 2):
                    hat(b + s / 4, 0.09 if s % 2 == 0 else 0.06)
                if i == BREAK - 1:  # its last bar: a fill under the drop
                    for s, m in ((10, 0), (11, 0), (12, 52), (13, 47), (14, 0), (15, 0)):
                        tom(b + s / 4, m, 0.3) if m else snare(b + s / 4, 0.2 + 0.02 * (s - 10))
            elif i == SWOOP:
                kit(b, 0, kicks=False, ghosts=False), kick(b, 0.5)
            elif i == SWOOP + 1:
                kick(b, 0.5), snare(b + 1, 0.3), kick(b + 2, 0.55), snare(b + 2, 0.3), snare(b + 3.5, 0.22), snare(b + 3.75, 0.3)
                for s in (0, 2, 4, 6):
                    hat(b + s / 4, 0.1)
            else:
                kit(b, i % 2)
                if STABS <= i < SWOOP and i % 2 == 1:
                    hat(b + 3.5, 0.1, open_=True)
        # The bass.
        line(bar(1), ((14, 1, 41), (15, 1, 42)), 0.26)  # its pickup
        for i in range(8):
            line(bar(VAMP + i), BASS_B if i % 2 else BASS_A)
        for i, pattern in enumerate((BASS_A, BASS_B, BASS_A, BASS_B, BASS_C_A, BASS_C_B, BASS_A, BASS_TURN)):
            line(bar(HOOK + i), pattern)
        for i in range(3):
            line(bar(RUN + i), BASS_HELD, 0.27)
        line(bar(RUN + 3), ((0, 2, 50),))
        for i, pattern in enumerate(BREAKS[p % 2]):
            line(bar(BREAK + i), pattern, 0.33)
        for i, pattern in enumerate((BASS_EB, BASS_D, BASS_EB, BASS_D)):
            line(bar(STABS + i), pattern)
        line(bar(SWOOP), ((0, 2, 43),)), line(bar(SWOOP + 1), ((0, 2, 43), (8, 2, 143)))
        # The kit's two bars: alone; then wood block and cowbell talking; then a cowbell.
        if p == 1:
            for s, hi in ((6, True), (7, True), (9, False), (18, False), (22, True), (23, True), (26, False), (27, False)):
                block(bar(POCKET) + s / 4, hi)
            cowbell(bar(POCKET) + 7.5)
        if p == 2:
            for s in (6, 14, 22, 27, 30):
                cowbell(bar(POCKET) + s / 4)
        # The vamp: the wood's two notes off the beat; second pass, clavinet scratches; third, the kalimba's figure.
        for i in range(8):
            b = bar(VAMP + i)
            for s in (3, 13) if i % 2 else (6,):
                marimba(b + s / 4, 70, 0.07, -0.3), marimba(b + s / 4, 77, 0.07, -0.3)
            if p == 1:
                for s in (2, 3) if i % 2 == 0 else (10, 11, 14):
                    clav(b + s / 4, (67,), 0.05, 0.04)
            if p == 2 and i % 2 == 0:
                play(b, FIGURE, kalimba, vol=0.07)
        # The tune.
        if p == 1:
            play(bar(HOOK), TUNE_B, marimba)
            for at, text in ANSWERS_B:
                play(bar(HOOK) + at, text, kalimba, vol=0.08)
        else:
            play(bar(HOOK), TUNE_A, marimba)
        if p == 2:  # stabs under it, and the kalimba an octave over its last two bars
            for i, chord in ((0, GM7), (2, GM7), (4, C9), (7, D7)):
                clav(bar(HOOK + i), chord, 0.05)
            clav(bar(HOOK + 7) + 1, D7, 0.05)
            play(bar(HOOK + 6), TUNE_A.split(" | ", 6)[6], kalimba, up=12, vol=0.07)
        # The run: up over a held D (the second pass: down); third pass, the kalimba an octave over its second half.
        play(bar(RUN), RUN_DOWN if p == 1 else RUN_UP, marimba)
        if p == 2:
            play(bar(RUN + 2), RUN_UP.split(" | ", 2)[2], kalimba, up=12, vol=0.07)
        # The break: the bass and the kit alone (second pass: a cowbell on the 2s).
        if p == 1:
            for i in range(4):
                cowbell(bar(BREAK + i) + 1.5, 0.06)
        # The chorus: stabs on E flat 9 and D7 sharp 9; second and third pass, the marimba between them.
        for i in range(4):
            b = bar(STABS + i)
            for s in STAB_AT if i < 3 else STAB_AT[:2]:
                clav(b + s / 4, D7 if i % 2 else EB9, 0.07 if s else 0.08)
            if p and i < 3:
                play(b + 2, LICKS[i % 2], marimba, vol=0.11)
                if p == 2:
                    play(b + 2, LICKS[i % 2], kalimba, up=12, vol=0.07)
        # Two swoops, wood block after the first, a last stab; then air, and the snare's pickup.
        b = bar(SWOOP)
        swoop(b, n("D5"), n("G5")), block(b + 2, True), block(b + 2.5, False), block(b + 3.25, True, 0.09)
        swoop(b + 4, n("F5"), n("D6"), 0.11)
        clav(b + 6, GM9, 0.09, 0.1), marimba(b + 6, n("G5"), 0.12)

    # ---- the mix: dry (the smallest of rooms, so headphones don't hear a void) ----
    levels = {"kick": 0.78, "snare": 1.5, "hat": 1.4, "wood": 2.0, "bass": 1.05, "marimba": 2.1, "kalimba": 2.1, "clav": 2.5, "swoop": 1.2}
    return x.mixdown(levels, lowpass=11000, room=0.05, room_s=0.3)


def main(out: str) -> None:
    write_wav(out, render())


if __name__ == "__main__":
    main(sys.argv[1])
