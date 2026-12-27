"""Song AU (Eric, Dec 27): his sneaky cartoon-funk strut, as the plan writes it: a loop of 3:02 (his one-minute loop,
three times). Every sample is computed (synth.py); nothing in it is recorded.

The track is Eric's own. He sent another assistant's write-up of it ("a minimalist 16-Bit Sneaky Cartoon-Funk /
Acid-Jazz Breakbeat track built around a bone-dry, ultra-syncopated percussion and bass pocket ... What makes this
track stand out is its restraint and negative space ... ~58-Second Master Loop, Repeated Three Times") and its plan,
note by note, with: "Ignore the time stamps here, just make the song about 2:30-2:45 long a little longer is fine
too". I first took the write-up for someone else's track and began a song on my own notes (song_at.py); he put that
right ("It's from my track ... it deconstructed it"), then asked for both. His own track and a plan built on it are
his to give (SOUNDS.md), so this one is the plan as written:
  - 142 to the minute (142.2 here, so the mix's transforms stay quick), the off 8ths late (58%), F Mixolydian with
    its blue notes, bone dry: no pad, no echo, no hall, every note short.
  - Every note the plan gives, where it gives it: the kit's pocket; the bass's two bars and the wood's two notes off
    the beat; the marimba's eight-bar tune; the run up and its bounce at the top; the four bars of bass and kit alone;
    the clavinet's stabs (B flat 9, C9 stepping down, F9 with G9 leaning into it); the two swoops (C to G, D to A,
    seven semitones in 180 ms), the ticks, the call and answer, the last stab on F9 and the snare's two-hit pickup.
  - The plan's patches: a pitch-swept kick, a snare with a rim's crack, 25 ms hats, wood block and cowbell; an FM
    bass that is nearly all pluck (down to 15% in 95 ms) with a pop on a note an octave up; an FM marimba gone in a
    tenth of a second; a clavinet cut at 85 ms; a nasal voice for the swoops.
Where the plan leaves a gap, the calls are mine and small:
  - Its loop is 36 bars; three of them make 3:02, a little over his 2:30 to 2:45 ("a little longer is fine too").
    Nothing is cut and the three passes are the same notes: his track is the loop three times.
  - Rhythms the plan names without placing: the bass under the run (its seven notes, two to a bar, on 1 and 3); the
    bass under the stabs (its notes, landing with the stabs); the last section's rimshot and cowbell (bar 34) and
    the six-note call and answer (8ths: three on the kalimba, three on the marimba); the ghost taps (two a bar); the
    fill before the break. The extra popped ghosts in the break's third bar are two quiet high Fs in its last beat.
  - A7 and A flat 7 in the stabs take the B flat 9's shape a step and two steps down. Under them the bass rests: the
    plan's bass line stops at B flat.
  - The swing is on the 8ths (16ths follow inside them).

  0:00 / 1:01 / 2:02  the kit alone, two bars
  0:03 / 1:04 / 2:05  the bass's two bars, four times; the wood's two notes off the beat
  0:17 / 1:18 / 2:18  his tune on the marimba
  0:30 / 1:31 / 2:32  the run up, the bass climbing under it; a fill
  0:37 / 1:38 / 2:39  the bass and the kit alone
  0:44 / 1:45 / 2:45  the stabs
  0:54 / 1:55 / 2:56  two swoops, ticks, the call and answer, the last stab; air, and the snare's pickup
  python3 song_au.py <out.wav> [speed, e.g. 1.5]
"""
import sys
from types import SimpleNamespace

import numpy as np

from song_r import beats, notes
from synth import SR, Mix, n, write_wav

PASS = 36  # the plan's bars
BARS = 3 * PASS
BEATS = 4 * BARS
SECS = 182.25  # 3:02; its length in samples (8,748,000) has only small factors, which keeps the mix's transforms quick
BPM = 60 * BEATS / SECS  # 142.2
S = 60 / BPM  # a beat's seconds
SWING = 0.58  # where in each beat its second 8th lands (0.5: straight)


def sw(b: float) -> float:
    """A beat's place once swung."""
    whole = np.floor(b + 1e-9)
    frac = b - whole
    return float(whole + (frac * 2 * SWING if frac < 0.5 else SWING + (frac - 0.5) * 2 * (1 - SWING)))


# ---- the sections of a pass (bars, from 0) ----
KIT, VAMP, HOOK, RUN, BREAK, STABS, RESET = 0, 2, 10, 18, 22, 26, 32
MARKS = [("kit", 0, 2), ("vamp", 2, 10), ("tune", 10, 18), ("run", 18, 22), ("break", 22, 26), ("stabs", 26, 32), ("reset", 32, 36),
         ("vamp2", 38, 46), ("tune2", 46, 54), ("stabs2", 62, 68), ("tune3", 82, 90), ("stabs3", 98, 104)]  # for measuring

# ---- the plan's notes ----
KICKS, SNARES, HATS = (0, 1.5, 2.5), (1, 3), (0, 0.5, 1, 1.5, 1.75, 2, 2.5, 3, 3.5)  # beats into the bar; 1.75: the hat's pickup
VAMP_ODD = "F2:.5 -:.5 F2:.25 Eb2:.25 F2:.5 Ab2:.5 A2:.5 C3:.5 -:.5"
VAMP_EVEN = "-:.5 D2:.5 Eb2:.5 F2:.5 -:.5 C2:.5 Eb2:.5 F2:.5"
PING = (n("A4"), n("Eb5"))  # the wood's two notes, on the "and" of 2 and of 4 in the even bars
TUNE = ("F5:.5 -:.5 D5:.5 C5:.5 A4:1 C5:.5 D5:.5 | Eb5:.5 D5:.5 C5:.5 A4:.5 F4:1 -:1 | F5:.5 -:.5 G5:.5 F5:.5 D5:.5 C5:.5 A4:1 | "
        "Bb4:.5 B4:.5 C5:.5 Eb5:.5 D5:1 -:1 | F5:.5 -:.5 D5:.5 C5:.5 A4:.5 Ab4:.5 G4:1 | C5:.5 Eb5:.5 F5:.5 G5:.5 A5:1 -:1 | "
        "G5:.5 F5:.5 Eb5:.5 D5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 | F4:1 C5:.5 F5:.5 -:2")
RUN_UP = ("F4:.5 G4:.5 Ab4:.5 A4:.5 Bb4:.5 C5:.5 D5:.5 Eb5:.5 | E5:.5 F5:.5 G5:.5 Ab5:.5 A5:.5 Bb5:.5 C6:.5 -:.5 | "
          "C6:.5 A5:.5 Bb5:.5 G5:.5 A5:.5 F5:.5 G5:.5 Eb5:.5 | F5:1 -:3")
RUN_BASS = "F2:2 G2:2 | Ab2:2 A2:2 | Bb2:2 B2:2 | C3:2 -:2"  # (its notes; two to a bar is my placing)
BREAK_BASS = ("F1:.5 F2:.5 -:.5 Eb2:.5 F2:.25 Ab2:.25 A2:.5 C3:.5 -:.5 | Bb1:.5 Bb2:.5 -:.5 A2:.5 G2:.5 F2:.5 Eb2:.5 D2:.5 | "
              "F1:.5 F2:.5 -:.5 Eb2:.5 F2:.25 Ab2:.25 A2:.5 C3:.5 -:.5 | F2:1 G2:1 Ab2:1 A2:1")
STAB_BASS = ("Bb1:.5 -:1 Bb2:.5 -:.5 F2:.5 Ab2:.5 -:.5 | Bb1:.5 Bb2:.5 -:1 F2:.5 -:.5 Ab2:.5 -:.5 | C2:.5 -:1 C2:.5 -:1 B1:.5 -:.5 | "
             "Bb1:.5 -:3.5 | F1:.5 F2:.5 -:.5 F2:.5 -:1.5 F2:.5 | F1:.5 F2:.5 -:.5 F2:.5 -:1.5 F2:.5")  # (its notes, landing with the stabs)
for _text, _beats in ((VAMP_ODD, 4), (VAMP_EVEN, 4), (TUNE, 32), (RUN_UP, 16), (RUN_BASS, 16), (BREAK_BASS, 16), (STAB_BASS, 24)):
    assert beats(_text) == _beats, (_text[:24], beats(_text))
BB9, B9, C9, F9, G9 = (62, 68, 72), (63, 69, 73), (64, 70, 74), (69, 75, 79), (71, 77, 81)  # D4 Ab4 C5; ...; E4 Bb4 D5; A4 Eb5 G5; B4 F5 A5
A7, AB7 = (61, 67, 71), (60, 66, 70)  # (the B flat 9's shape, a step and two steps down)
STAB_AT = ((0, 0, BB9), (0, 1.5, BB9), (0, 3, BB9), (1, 0.5, BB9), (1, 2, BB9), (1, 3.5, B9), (2, 0, C9), (2, 1.5, C9), (2, 3, B9),
           (3, 0, BB9), (3, 1.5, A7), (3, 3, AB7), (4, 0, F9), (4, 1.5, F9), (4, 3, G9), (4, 3.5, F9), (5, 0, F9), (5, 1.5, F9), (5, 3, G9), (5, 3.5, F9))  # (bar, beat, chord)
CALL, ANSWER = "F5:.5 Eb5:.5 C5:.5", "A4:.5 C5:.5 F5:.5"


def band(x, rng, beat_s):
    """The song's instruments on mix `x`, a beat `beat_s` seconds long: everything below, by name."""
    sr = x.sr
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

    def snare(b, vol=0.3, ghost=False, body=True):
        """The snare with a rim's crack on it. `ghost`: a quiet tap, no crack. Not `body`: the rimshot alone."""
        k = int((0.07 if ghost else 0.16) * sr)
        t = np.arange(k) / sr
        w = np.zeros(k)
        if body:
            w += 0.6 * np.sin(tau * np.cumsum(195 + 70 * np.exp(-t / 0.01)) / sr) * np.exp(-t / 0.03) + hiss(k, 9000, 0.5) * np.exp(-t / (0.02 if ghost else 0.05))
        if not ghost:
            w += 0.9 * (np.sin(tau * 1750 * t) + 0.6 * np.sin(tau * 1130 * t + 1)) * np.exp(-t / 0.008) + (0 if body else 0.5 * hiss(k, 9000, 0.5) * np.exp(-t / 0.004))
        put("snare", b, w * tail(k) * vol * (0.25 if ghost else 1.0), 0.05)

    def hat(b, vol=0.1):
        k = int(0.045 * sr)
        t = np.arange(k) / sr
        put("hat", b, hiss(k, 15000, 0.95) * np.exp(-t / 0.01) * tail(k) * vol, 0.3)

    def cowbell(b, vol=0.07, pan=0.4):
        k = int(0.16 * sr)
        t = np.arange(k) / sr
        put("wood", b, (np.tanh(3 * np.sin(tau * 587 * t)) + np.tanh(3 * np.sin(tau * 845 * t))) * np.exp(-t / 0.045) * np.minimum(1, t / 0.0005) * tail(k) * vol, pan)

    def block(b, hi=True, vol=0.12, pan=-0.4):
        k = int(0.07 * sr)
        t = np.arange(k) / sr
        f = 1250 if hi else 880
        put("wood", b, (np.sin(tau * f * t) + 0.4 * np.sin(tau * 2.4 * f * t + 1)) * np.exp(-t / 0.014) * np.minimum(1, t / 0.0005) * tail(k) * vol, pan)

    def tom(b, m, vol=0.3):
        k = int(0.16 * sr)
        t = np.arange(k) / sr
        put("snare", b, np.sin(tau * np.cumsum(x.hz(m) * (1 + 0.5 * np.exp(-t / 0.02))) / sr) * np.exp(-t / 0.06) * tail(k) * vol, 0.3 if m > 48 else -0.3)

    def crash(b, vol=0.12):
        """A crash, choked: it is gone inside the beat, so the air after the last stab is air."""
        k = int(0.3 * sr)
        t = np.arange(k) / sr
        put("hat", b, hiss(k, 17000, 0.9) * np.exp(-t / 0.07) * np.clip((0.28 - t) / 0.03, 0, 1) * vol, -0.2)

    def pocket(b, kicks=True, backbeat=True):
        """A bar of the plan's groove; two quiet ghost taps."""
        for at in KICKS if kicks else ():
            kick(b + at, 0.5 if at == 0 else 0.42)
        for at in SNARES if backbeat else ():
            snare(b + at, 0.3)
        for at in (2.25, 3.75) if backbeat else ():
            snare(b + at, 0.3 * rng.uniform(0.8, 1.1), ghost=True)
        for at in HATS:
            hat(b + at, (0.1 if at % 1 == 0 else 0.075) * rng.uniform(0.9, 1.1))

    # ---- the bass: FM, nearly all pluck ----
    def bass(b, d, m, vol=0.3, pop=False):
        """A note of the bass, `d` beats (it stops short of the next): down to 15% in 95 ms, 25 ms to let go. `pop`: the
        woody pop of a note an octave up."""
        gate = max(0.07, (sw(b + d) - sw(b)) * beat_s * 0.8)
        k = int((gate + 0.03) * sr)
        t = np.arange(k) / sr
        ph = tau * x.hz(m) * t
        push = (4.2 if pop else 2.3) * np.exp(-t / (0.028 if pop else 0.045)) + 0.3
        w = np.sin(ph + push * np.sin((2 if pop else 1) * ph)) + 0.5 * np.sin(ph) + 0.35 * np.sin(2 * ph) * np.exp(-t / 0.12)
        if pop:
            w += 0.5 * hiss(k, 7000, 0.6) * np.exp(-t / 0.003)
        amp = (0.15 + 0.85 * np.exp(-t / 0.032)) * np.minimum(1, t / 0.0015) * np.clip((gate + 0.025 - t) / 0.025, 0, 1)
        put("bass", b, np.tanh(1.3 * w) * amp * vol * (0.85 if pop else 1.0))

    def line(start, text, vol=0.3, up=0):
        last = None
        for b, d, m in notes(start, text):
            bass(b, d, m + up, vol, pop=last is not None and m - last == 12)
            last = m

    # ---- the wood: the FM marimba (gone in a tenth of a second), a kalimba for the call ----
    struck = {}

    def marimba(b, m, vol=0.12, pan=-0.15):
        if ("m", m) not in struck:
            k = int(0.4 * sr)
            t = np.arange(k) / sr
            f = x.hz(m)
            w = np.sin(tau * f * t + 1.4 * np.exp(-t / 0.018) * np.sin(tau * 4 * f * t)) * np.exp(-t / (0.05 * (523 / f) ** 0.3))
            w += 0.22 * np.sin(tau * 9.9 * f * t) * np.exp(-t / 0.01) * (9.9 * f < 0.45 * SR)
            struck[("m", m)] = (w + 0.25 * hiss(k, 5000, 0.3) * np.exp(-t / 0.002)) * np.minimum(1, t / 0.0006) * tail(k)
        put("marimba", b, struck[("m", m)] * vol, pan)

    def kalimba(b, m, vol=0.1, pan=0.35, bus="marimba"):
        if ("k", m) not in struck:
            k = int(0.6 * sr)
            t = np.arange(k) / sr
            f = x.hz(m)
            w = np.sin(tau * f * t + 0.5 * np.exp(-t / 0.05) * np.sin(tau * 5.4 * f * t)) * np.exp(-t / (0.12 * (523 / f) ** 0.3))
            w += 0.15 * np.sin(tau * 6.27 * f * t) * np.exp(-t / 0.04) * (6.27 * f < 0.45 * SR)
            struck[("k", m)] = (w + 0.3 * hiss(k, 8000, 0.5) * np.exp(-t / 0.0015)) * np.minimum(1, t / 0.0005) * tail(k)
        put(bus, b, struck[("k", m)] * vol, pan)

    def play(start, text, voice, up=0, **kw):
        for b, _, m in notes(start, text):
            voice(b, m + up, **kw)

    # ---- the clavinet, the swoop ----
    def clav(b, ms, vol=0.07, gate=0.085, pan=0.2):
        """A stab: each note a narrow pulse (a plucked, nasal string), brightest near 1500 Hz, cut off at 85 ms."""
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
        """The cheeky voice: up from `low` to `high` in 180 ms, a light wobble at the top; nasal, its mouth opening from
        "oo" to "ee" as it rises."""
        rise, long = 0.18, min(0.6, 1.9 * beat_s)  # (out of the way before the ticks on 3)
        k = int(long * sr)
        t = np.arange(k) / sr
        u = np.clip(t / rise, 0, 1)
        u = u * u * (3 - 2 * u)
        f = x.hz(low + (high - low) * u + 0.3 * np.clip((t - rise) / 0.08, 0, 1) * np.sin(tau * 6.5 * (t - rise)))
        ph = tau * np.cumsum(f) / sr
        mouth = 850 + 1450 * u
        w = np.zeros(k)
        for h in range(1, 12):
            fh = h * f
            w += (0.35 * np.exp(-0.5 * ((fh - 420) / 220) ** 2) + np.exp(-0.5 * ((fh - mouth) / (0.14 * mouth + 90)) ** 2) + 0.05) / np.sqrt(h) * np.sin(h * ph)
        put("swoop", b, w / np.sqrt(np.mean(w**2)) * np.minimum(1, t / 0.012) * np.clip((long - 0.02 - t) / 0.06, 0, 1) * (0.6 + 0.4 * u) * vol, pan)

    return SimpleNamespace(**{k: v for k, v in locals().items() if callable(v)})


def render(speed: float = 1.0) -> np.ndarray:
    """The song (stereo, at the mix's own level). `speed`: how many times the plan's pace (Eric, Dec 27: "crank the
    speed up on #1 to like 1.5x"): the same notes at the same pitch, sooner; each sound keeps its own length."""
    x = Mix(SECS / speed, BEATS, os=2, seed=1228)
    v = band(x, np.random.default_rng(1228), S / speed)
    kick, snare, hat, cowbell, tom, crash, pocket = v.kick, v.snare, v.hat, v.cowbell, v.tom, v.crash, v.pocket
    bass, line, marimba, kalimba, play, clav, swoop = v.bass, v.line, v.marimba, v.kalimba, v.play, v.clav, v.swoop

    # ---- his loop, three times ----
    for p in range(3):
        bar = lambda i: 4 * (PASS * p + i)  # a bar's first beat
        # The kit: the plan's pocket; a kick and rimshot pulse under the run; hats alone under the call; air at the end.
        for i in range(PASS):
            b = bar(i)
            if RUN <= i < BREAK:
                kick(b, 0.5), kick(b + 2, 0.45), snare(b + 1, 0.3, body=False)
                for at in (0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5):
                    hat(b + at, 0.07 if at % 1 == 0 else 0.05)
                if i < BREAK - 1:
                    snare(b + 3, 0.3, body=False)
                else:  # the fill into the break
                    for at, m in ((2, 0), (2.5, 0), (2.75, 52), (3, 47), (3.5, 0), (3.75, 0)):
                        tom(b + at, m, 0.3) if m else snare(b + at, 0.22 + 0.04 * (at - 2))
            elif i == RESET + 2:
                pocket(b, kicks=False, backbeat=False)
            elif i == RESET + 3:
                kick(b, 0.55), crash(b), snare(b + 3.5, 0.24), snare(b + 3.75, 0.32)
            else:
                pocket(b)
        # The bass.
        for i in range(16):  # its two bars, under the wood and on under the tune
            line(bar(VAMP + i), VAMP_EVEN if i % 2 else VAMP_ODD)
        line(bar(RUN), RUN_BASS), line(bar(BREAK), BREAK_BASS, 0.33), line(bar(STABS), STAB_BASS)
        bass(bar(BREAK + 2) + 3.5, 0.25, 53, 0.16, pop=True), bass(bar(BREAK + 2) + 3.75, 0.25, 53, 0.2, pop=True)  # the third bar's ghosts
        for i in range(4):
            bass(bar(RESET + i), 0.5, 41, 0.33 if i == 3 else 0.3)
        # The wood's two notes, off the beat in the vamp's even bars.
        for i in range(1, 8, 2):
            for at in (1.5, 3.5):
                marimba(bar(VAMP + i) + at, PING[0], 0.08, -0.3), marimba(bar(VAMP + i) + at, PING[1], 0.08, -0.3)
        # His tune; the run.
        play(bar(HOOK), TUNE, marimba)
        play(bar(RUN), RUN_UP, marimba)
        # The stabs.
        for i, at, chord in STAB_AT:
            clav(bar(STABS + i) + at, chord)
        # The reset: two swoops and their ticks; the call and its answer; the last stab.
        b = bar(RESET)
        swoop(b, n("C5"), n("G5")), marimba(b + 2, n("F5"), 0.12), marimba(b + 3, n("C5"), 0.12)
        swoop(b + 4, n("D5"), n("A5"))
        snare(b + 6, 0.26, body=False), cowbell(b + 6.5), snare(b + 7.25, 0.22, body=False), cowbell(b + 7.5)
        play(b + 8, CALL, kalimba), play(b + 10, ANSWER, marimba)
        clav(b + 12, F9, 0.09, 0.1)

    # ---- the mix: dry (the smallest of rooms, so headphones don't hear a void) ----
    levels = {"kick": 0.78, "snare": 1.5, "hat": 1.75, "wood": 2.0, "bass": 1.5, "marimba": 3.3, "clav": 3.1, "swoop": 1.6}
    return x.mixdown(levels, lowpass=11000, room=0.05, room_s=0.3)


def main(out: str, speed: str = "1") -> None:
    write_wav(out, render(float(speed)))


if __name__ == "__main__":
    main(*sys.argv[1:])
