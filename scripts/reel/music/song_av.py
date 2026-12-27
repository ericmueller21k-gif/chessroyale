"""Song AV (Eric, Dec 27): his sneaky cartoon-funk strut made into a whole song: a loop of 2:42, faster, with more in
it. Every sample is computed (synth.py); nothing in it is recorded.

song_au.py is his own track as its plan writes it: a one-minute loop, three times. He heard it, and it at 1.5 times
the pace, and said: "it's also a 1 min loop I want it to be longer and not loop so might need your help coming up
with more, it's honestly just not hitting the way I'd like, speeding up helps the first version of the 2, but should
be just slightly lower bpm"; and then: "I feel like it also just needs more going on in the song, like more
instruments and layering". So this one:
  - His, untouched: every note of his loop (song_au.py's lists), at the same pitch: the kit's pocket, the bass's two
    bars, the tune, the run, the break, the stabs, the swoops and the reset. His loop is played whole once (0:00),
    again without its two bars of kit and with half its vamp (1:13), and its tune, stabs and reset close the song.
  - The pace: 198.5 to the minute (his 142 times 1.4: "slightly lower" than the 213 he heard).
  - Mine, the "more": three new stretches between his, in his key and manner. A second tune on the kalimba over his
    bass line moved to B flat and C (0:44); the clavinet and the marimba talking (0:53), a run down (1:03) and four
    bars of percussion (1:08); a half-time tiptoe (1:49), a marimba solo over his vamp (1:59) and his run again.
  - Mine, the layering: a shaker, congas, an organ chopping on the off-beats, a steel pan a third under his tune, a
    kalimba answering in its rests, brass on the stabs with handclaps and a tambourine, marimba licks between the
    stabs. They come in by degrees: the first vamp is nearly as bare as his; the last tune has everything.
His reset keeps its air each time (two swoops, ticks, a stab, silence, the snare's pickup): nothing is added there.
It still joins end to start, so the game can loop it; nothing in it repeats but his own material coming back.

  0:00  the kit alone; his bass and the wood (a shaker; congas from 0:07)
  0:12  his tune on the marimba, an organ chopping under it      0:22  his run     0:27  his break (bass and kit)
  0:31  his stabs, brass and handclaps with them                 0:39  his reset: swoops, ticks, the last stab, air
  0:44  a second tune: kalimba and steel pan, his bass line on B flat and C
  0:53  the clavinet and brass call, the marimba answers         1:03  a run down    1:08  percussion alone
  1:13  his vamp, tune (steel pan under it, kalimba answering), run, break, stabs (marimba licks), reset
  1:49  a half-time tiptoe: marimba, then a kalimba echoing it   1:59  a marimba solo over his vamp   2:08  his run
  2:13  his break, two bars of vamp, his tune with everything    2:30  his stabs    2:37  his reset, and round
  python3 song_av.py <out.wav>
"""
import sys

import numpy as np

from song_au import ANSWER, BREAK_BASS, CALL, F9, PING, RUN_BASS, RUN_UP, STAB_AT, STAB_BASS, TUNE, VAMP_EVEN, VAMP_ODD, band, sw
from song_r import beats, notes
from synth import SR, Mix, n, write_wav

# ---- the song: (what, bars); his loop's sections by their names in song_au.py ----
SECTIONS = (("kit", 2), ("vamp", 8), ("tune", 8), ("run", 4), ("break", 4), ("stabs", 6), ("reset", 4),
            ("tune2", 8), ("talk", 8), ("down", 4), ("drums", 4),
            ("vamp", 4), ("tune", 8), ("run", 4), ("break", 4), ("stabs", 6), ("reset", 4),
            ("tiptoe", 8), ("solo", 8), ("run", 4),
            ("break", 4), ("vamp", 2), ("tune", 8), ("stabs", 6), ("reset", 4))
BARS = sum(bars for _, bars in SECTIONS)  # 134
BEATS = 4 * BARS
SECS = 162.0  # 2:42; its length in samples (7,776,000) has only small factors, which keeps the mix's transforms quick
BPM = 60 * BEATS / SECS  # 198.5
S = 60 / BPM  # a beat's seconds
MARKS = [("kit", 0, 2), ("vamp", 2, 10), ("tune", 10, 18), ("break", 22, 26), ("stabs", 26, 32), ("reset", 32, 36), ("tune2", 36, 44),
         ("talk", 44, 52), ("drums", 56, 60), ("tuneB", 64, 72), ("tiptoe", 90, 98), ("solo", 98, 106), ("tuneC", 116, 124), ("stabsC", 124, 130)]

# ---- mine: the new stretches ----
TUNE_2 = ("D5:.5 -:.5 F5:.5 D5:.5 Bb4:1 Ab4:.5 Bb4:.5 | D5:.5 F5:.5 Ab5:.5 F5:.5 D5:1 -:1 | C5:.5 -:.5 Eb5:.5 C5:.5 A4:1 Ab4:.5 A4:.5 | "
          "C5:.5 A4:.5 G4:.5 F4:.5 -:.5 C5:.5 Eb5:.5 F5:.5 | Ab5:.5 -:.5 F5:.5 D5:.5 Bb4:1 D5:.5 F5:.5 | G5:.5 F5:.5 D5:.5 Bb4:.5 Ab4:1 -:1 | "
          "E5:.5 -:.5 G5:.5 E5:.5 C5:.5 Bb4:.5 G4:1 | Bb4:.5 B4:.5 C5:.5 E5:.5 G5:.5 Bb5:.5 C6:1")
TUNE_2_ON = (5, 5, 0, 0, 5, 5, 7, 7)  # its chords, bar by bar: B flat, F, C (semitones over F; his bass line moves with them)
TALK = ("F4:.5 -:.5 Ab4:.25 A4:.25 C5:.5 -:.5 Eb5:.5 C5:.5 -:.5", "F4:.5 -:.5 Ab4:.25 A4:.25 C5:.5 -:.5 F5:.5 Eb5:.5 -:.5")  # the clavinet's call
REPLIES = ("-:.5 F5:.5 Eb5:.5 C5:.5 A4:.5 C5:.5 -:1", "-:.5 A5:.5 G5:.5 F5:.5 Eb5:.5 C5:.5 -:1", "-:.5 C6:.5 A5:.5 F5:.5 Eb5:.5 D5:.5 C5:1")
TOGETHER = "F5:.5 Eb5:.5 C5:.5 Ab4:.5 A4:1 -:1"
RUN_DOWN = ("C6:.5 Bb5:.5 A5:.5 Ab5:.5 G5:.5 F5:.5 E5:.5 Eb5:.5 | D5:.5 C5:.5 Bb4:.5 A4:.5 Ab4:.5 G4:.5 F4:.5 -:.5 | "
            "F4:.5 A4:.5 G4:.5 Bb4:.5 A4:.5 C5:.5 Bb4:.5 D5:.5 | C5:1 -:3")
RUN_DOWN_BASS = "C3:2 B2:2 | Bb2:2 A2:2 | Ab2:2 G2:2 | F2:2 -:2"
TIPTOE = ("F4:.5 -:.5 Ab4:.5 -:.5 A4:.5 -:.5 C5:.5 -:.5 | Eb5:.5 -:.5 D5:.5 -:.5 C5:.5 -:.5 A4:.5 -:.5",
          "F4:.5 -:.5 Ab4:.5 -:.5 A4:.5 -:.5 C5:.5 -:.5 | Eb5:.5 -:.5 F5:.5 -:.5 G5:.5 Ab5:.5 A5:1")
TIPTOE_BASS = "F2:.5 -:3.5 | -:2.5 C2:.5 Eb2:.5 E2:.5"
SOLO = ("A5:.5 -:.5 F5:.5 D5:.5 C5:.5 D5:.5 F5:.5 -:.5 | Ab5:.25 A5:.25 C6:.5 A5:.5 F5:.5 -:.5 Eb5:.5 D5:.5 C5:.5 | "
        "A4:.5 C5:.5 D5:.5 F5:.5 -:.5 G5:.5 A5:.5 C6:.5 | D6:.5 C6:.5 A5:.5 G5:.5 F5:1 -:1 | F5:.5 -:.5 Ab5:.5 A5:.5 -:.5 C6:.5 -:.5 Eb6:.5 | "
        "D6:.5 C6:.5 A5:.5 F5:.5 G5:.5 Eb5:.5 F5:1 | C5:.5 D5:.5 Eb5:.5 E5:.5 F5:.5 G5:.5 Ab5:.5 A5:.5 | C6:1 -:.5 A5:.5 F5:1 -:1")
for _text, _beats in ((TUNE_2, 32), (TALK[0], 4), (TALK[1], 4), (REPLIES[0], 4), (REPLIES[1], 4), (REPLIES[2], 4), (TOGETHER, 4), (RUN_DOWN, 16),
                      (RUN_DOWN_BASS, 16), (TIPTOE[0], 8), (TIPTOE[1], 8), (TIPTOE_BASS, 8), (SOLO, 32)):
    assert beats(_text) == _beats, (_text[:24], beats(_text))
# ---- mine: what is laid over his ----
ANSWERS = ((7, "C6:.5 A5:.5"), (15, "F6:.5 D6:.5"), (23, "C6:.5 F6:.5"), (30, "-:.5 A5:.5 C6:.5 F6:.5"))  # the kalimba, in his tune's rests (beats in)
LICKS = ((0, 2, "F5:.5 D5:.5"), (1, 1, "Ab5:.5 F5:.5"), (1, 2.5, "D5:.5 C5:.5"), (2, 2, "G5:.5 E5:.5"), (3, 2, "G5:.5 E5:.5"), (4, 2, "C5:.5 A4:.5"), (5, 2, "Eb5:.5 C5:.5"))  # the marimba between his stabs (bar, beat)
THIRD = {5: 3, 7: 4, 9: 4, 10: 3, 0: 3, 2: 4, 3: 3, 8: 3, 11: 3, 4: 4}  # a third under each note of his scale (semitones down, by pitch class)
CHOP = {0: (57, 63, 67), 5: (56, 60, 62), 7: (58, 62, 64)}  # the organ's chord on F, B flat, C
CONGAS = (((0.5, 1), (1.5, 0), (1.75, 0), (2.5, 1), (3.5, 0)), ((0.5, 1), (1, 1), (1.5, 0), (2.5, 1), (3, 0), (3.5, 1)))  # (beat, high?): two bars that take turns


def render() -> np.ndarray:
    """The song (stereo, at the mix's own level)."""
    x = Mix(SECS, BEATS, os=2, seed=1229)
    rng = np.random.default_rng(1229)
    v = band(x, rng, S)
    put, hiss, tail, sr, tau = v.put, v.hiss, v.tail, x.sr, 2 * np.pi
    kick, snare, hat, cowbell, block, tom, crash, pocket = v.kick, v.snare, v.hat, v.cowbell, v.block, v.tom, v.crash, v.pocket
    bass, line, marimba, play, clav, swoop = v.bass, v.line, v.marimba, v.play, v.clav, v.swoop

    def kalimba(b, m, vol=0.1, pan=0.35):
        v.kalimba(b, m, vol, pan, bus="kalimba")

    # ---- the layers ----
    def shaker(b, vol=0.03):
        k = int(0.06 * sr)
        t = np.arange(k) / sr
        put("shaker", b, hiss(k, 16000, 0.9) * np.minimum(1, t / 0.012) * np.exp(-t / 0.018) * tail(k) * vol, -0.35)

    def tambourine(b, vol=0.02):
        k = int(0.14 * sr)
        t = np.arange(k) / sr
        put("shaker", b, hiss(k, 18000, 0.97) * np.exp(-t / 0.05) * (1 + 0.5 * np.sin(tau * 38 * t)) * tail(k) * vol, 0.45)

    def clap(b, vol=0.2):
        """Hands: three quick slaps and the room's short answer."""
        k = int(0.16 * sr)
        t = np.arange(k) / sr
        env = sum(0.6 * np.exp(-np.maximum(0, t - d) / 0.01) * (t >= d) for d in (0, 0.011, 0.023)) + np.exp(-np.maximum(0, t - 0.023) / 0.05) * (t >= 0.023)
        put("clap", b, hiss(k, 11000, 0.7) * env * tail(k) * vol, -0.1)

    def conga(b, high=True, vol=0.2):
        k = int(0.22 * sr)
        t = np.arange(k) / sr
        w = np.sin(tau * np.cumsum((340 if high else 225) * (1 + 0.12 * np.exp(-t / 0.012))) / sr) * np.exp(-t / (0.07 if high else 0.1)) + 0.3 * hiss(k, 4000, 0.4) * np.exp(-t / 0.004)
        put("conga", b, w * np.minimum(1, t / 0.001) * tail(k) * vol, 0.4 if high else 0.15)

    def organ(b, ms, d=0.25, vol=0.03, pan=-0.25):
        """An organ's chord, `d` beats: four drawbars, the key's click, cut off clean."""
        gate = max(0.08, d * S * 0.9)
        k = int((gate + 0.03) * sr)
        t = np.arange(k) / sr
        w = sum(a * np.sin(tau * h * x.hz(m) * t + h + m) for m in ms for h, a in ((1, 1.0), (2, 0.7), (3, 0.5), (4, 0.35), (6, 0.15)))
        amp = np.minimum(1, t / 0.004) * np.clip((gate + 0.02 - t) / 0.02, 0, 1) * (1 + 0.08 * np.sin(tau * 6.3 * t))
        put("organ", b, (w + 0.5 * hiss(k, 6000) * np.exp(-t / 0.002)) * amp * vol, pan)

    def brass(b, ms, d=0.4, vol=0.06, pan=0.3):
        """Horns: FM brass, two players a hair apart on each note, the tone opening as it is blown."""
        gate = max(0.1, d * S)
        k = int((gate + 0.05) * sr)
        t = np.arange(k) / sr
        push = 3.2 * np.minimum(1, t / 0.03) * np.exp(-t / 0.25) + 0.6
        w = np.zeros(k)
        for m in ms:
            for cents in (-6, 5):
                ph = tau * x.hz(m + cents / 100) * t
                w += np.sin(ph + push * np.sin(ph))
        amp = np.minimum(1, t / 0.015) * np.clip((gate + 0.04 - t) / 0.04, 0, 1) * (0.75 + 0.25 * np.exp(-t / 0.08))
        put("brass", b, w * amp * vol, pan)

    def steel(b, m, vol=0.1, pan=0.25):
        """A steel pan's note, cut short."""
        k = int(0.32 * sr)
        put("steel", b, x.struck("pan", m)[:k] * tail(k, 0.08) * vol, pan)

    def under(m):
        return m - THIRD.get(m % 12, 3)

    # ---- what a section is made of ----
    def groove(b0, bars, kind="pocket"):
        """The kit: his pocket; his pulse under a run (a fill in its last bar); or half time."""
        for i in range(bars):
            b = b0 + 4 * i
            if kind == "pocket":
                pocket(b)
            elif kind == "run":
                kick(b, 0.5), kick(b + 2, 0.45), snare(b + 1, 0.3, body=False)
                for at in (0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5):
                    hat(b + at, 0.07 if at % 1 == 0 else 0.05)
                if i < bars - 1:
                    snare(b + 3, 0.3, body=False)
                else:
                    for at, m in ((2, 0), (2.5, 0), (2.75, 52), (3, 47), (3.5, 0), (3.75, 0)):
                        tom(b + at, m, 0.3) if m else snare(b + at, 0.22 + 0.04 * (at - 2))
            else:
                kick(b, 0.5), kick(b + 2.5, 0.3), snare(b + 2, 0.3, body=False)
                for at in range(4):
                    hat(b + at, 0.08)

    def hands(b0, bars, shake=1, congas=True, claps=False, tamb=False, cow=False):
        """The percussion laid on the kit. `shake`: 0 none, 1 8ths, 2 16ths."""
        for i in range(bars):
            b = b0 + 4 * i
            for s in range(0, 16, 2 if shake == 1 else 1) if shake else ():
                shaker(b + s / 4, (0.04 if s % 4 == 2 else 0.022) * rng.uniform(0.85, 1.1))
            for at, high in CONGAS[i % 2] if congas else ():
                conga(b + at, bool(high), 0.2 * rng.uniform(0.85, 1.1))
            if claps:
                clap(b + 1), clap(b + 3)
            for at in (0.5, 1.5, 2.5, 3.5) if tamb else ():
                tambourine(b + at)
            if cow:
                cowbell(b + 1.5, 0.06)

    def chops(b0, bars, on=0):
        """The organ on the "and" of 1 and of 3."""
        for i in range(bars):
            organ(b0 + 4 * i + 0.5, CHOP[on]), organ(b0 + 4 * i + 2.5, CHOP[on])

    def vamp_bass(b0, bars, on=0):
        for i in range(bars):
            line(b0 + 4 * i, VAMP_EVEN if i % 2 else VAMP_ODD, up=on)

    def pings(b, on=0):
        for at in (1.5, 3.5):
            marimba(b + at, PING[0] + on, 0.08, -0.3), marimba(b + at, PING[1] + on, 0.08, -0.3)

    def scratch(b0, bars):
        for i in range(bars):
            for at in (0.75, 2.75, 3.25) if i % 2 else (1.75, 2.75):
                clav(b0 + 4 * i + at, (65,), 0.035, 0.03)

    # ---- the song ----
    seen = {}
    b0 = 0
    for what, bars in SECTIONS:
        nth = seen[what] = seen.get(what, -1) + 1  # 0 the first time this kind of section comes, 1 the second, ...
        if what == "kit":
            groove(b0, bars)
        elif what == "vamp":  # his: the bass's two bars, the wood's two notes; mine: shaker, congas, (later) clavinet scratches
            groove(b0, bars), vamp_bass(b0, bars)
            for i in range(1, bars, 2):
                pings(b0 + 4 * i)
            hands(b0, bars, congas=False)
            if nth == 0:
                hands(b0 + 16, 4, shake=0)
            else:
                hands(b0, bars, shake=0), scratch(b0, bars)
        elif what == "tune":  # his tune on the marimba over his bass; mine: the layers
            groove(b0, bars), vamp_bass(b0, bars), chops(b0, bars), hands(b0, bars, claps=nth == 2)
            play(b0, TUNE, marimba)
            if nth:
                for b, _, m in notes(b0, TUNE):
                    steel(b, under(m), 0.085)
            if nth == 1:
                for at, text in ANSWERS:
                    play(b0 + at, text, kalimba)
            if nth == 2:
                play(b0, TUNE, kalimba, vol=0.07)
                for at in (7, 15, 23, 30.5):
                    brass(b0 + at, PING), brass(b0 + at + 0.5, PING)
        elif what == "run":  # his run and its bass; mine: the voices that join it
            groove(b0, bars, "run"), line(b0, RUN_BASS), hands(b0, bars, shake=2, congas=False)
            play(b0, RUN_UP, marimba)
            for b, _, m in notes(b0, RUN_UP):
                steel(b, m, 0.085)
                if nth:
                    kalimba(b, m, 0.09)
            if nth == 2:
                for b, _, m in notes(b0 + 8, RUN_UP.split(" | ")[2]):
                    brass(b, (m - 12,), 0.3, 0.07)
        elif what == "break":  # his: the bass and the kit alone; mine: hands
            groove(b0, bars), line(b0, BREAK_BASS, 0.33)
            bass(b0 + 11.5, 0.25, 53, 0.16, pop=True), bass(b0 + 11.75, 0.25, 53, 0.2, pop=True)
            hands(b0, bars, cow=nth > 0, claps=nth == 2)
        elif what == "stabs":  # his stabs and bass; mine: brass and organ on them, claps, a tambourine, (later) licks
            groove(b0, bars), line(b0, STAB_BASS), hands(b0, bars, claps=True, tamb=True)
            for i, at, chord in STAB_AT:
                b = b0 + 4 * i + at
                clav(b, chord), brass(b, chord[1:], 0.35), organ(b, tuple(m - 12 for m in chord), 0.5, 0.022)
            for i, at, text in LICKS if nth else ():
                play(b0 + 4 * i + at, text, marimba, vol=0.11)
                if nth == 2:
                    play(b0 + 4 * i + at, text, kalimba, up=12, vol=0.08)
        elif what == "reset":  # his, as it is: two swoops and their ticks, the call and its answer, the last stab, air
            groove(b0, 2), pocket(b0 + 8, kicks=False, backbeat=False)
            kick(b0 + 12, 0.55), crash(b0 + 12), snare(b0 + 15.5, 0.24), snare(b0 + 15.75, 0.32)
            for i in range(4):
                bass(b0 + 4 * i, 0.5, 41, 0.33 if i == 3 else 0.3)
            swoop(b0, n("C5"), n("G5")), marimba(b0 + 2, n("F5"), 0.12), marimba(b0 + 3, n("C5"), 0.12)
            swoop(b0 + 4, n("D5"), n("A5"))
            snare(b0 + 6, 0.26, body=False), cowbell(b0 + 6.5), snare(b0 + 7.25, 0.22, body=False), cowbell(b0 + 7.5)
            play(b0 + 8, CALL, v.kalimba), play(b0 + 10, ANSWER, marimba)
            clav(b0 + 12, F9, 0.09, 0.1)
        elif what == "tune2":  # mine: a second tune, kalimba and steel pan, over his bass line on B flat, F and C
            groove(b0, bars), hands(b0, bars)
            for i, on in enumerate(TUNE_2_ON):
                line(b0 + 4 * i, VAMP_EVEN if i % 2 else VAMP_ODD, up=on), chops(b0 + 4 * i, 1, on)
                if i % 2:
                    pings(b0 + 4 * i, on)
            play(b0, TUNE_2, kalimba, vol=0.09)
            play(b0, TUNE_2, steel, up=-12, vol=0.085)
        elif what == "talk":  # mine: the clavinet and brass call, the marimba and steel pan answer
            groove(b0, bars), vamp_bass(b0, bars), chops(b0, bars), hands(b0, bars, claps=True)
            for i in range(0, 8, 2):
                for b, d, m in notes(b0 + 4 * i, TALK[i == 4]):
                    clav(b, (m - 12, m), 0.07, 0.07), brass(b, (m,), d * 0.7, 0.05)
            for i, text in zip((1, 3, 5), REPLIES):
                play(b0 + 4 * i, text, marimba), play(b0 + 4 * i, text, steel, vol=0.085)
            for b, d, m in notes(b0 + 28, TOGETHER):
                clav(b, (m - 12, m), 0.07, 0.07), brass(b, (m,), d * 0.7, 0.05), marimba(b, m), steel(b, m, 0.085)
        elif what == "down":  # mine: a run down, the bass stepping down under it
            groove(b0, bars, "run"), line(b0, RUN_DOWN_BASS), hands(b0, bars, shake=2, congas=False)
            play(b0, RUN_DOWN, marimba), play(b0, RUN_DOWN, steel, vol=0.085)
        elif what == "drums":  # mine: the kit and the hands alone; the bass on the 1s, and its pickup
            groove(b0, bars), hands(b0, bars, shake=2, cow=True)
            for i in range(4):
                bass(b0 + 4 * i, 0.5, 41)
            line(b0 + 15, "Eb2:.5 E2:.5")
            for at, high in ((1.5, 1), (1.75, 1), (2.5, 0), (5, 0), (5.5, 1), (6, 1), (7, 0), (7.5, 0), (9.5, 1), (9.75, 1), (10.5, 0), (11.5, 1), (13.5, 1), (14, 0), (14.5, 1)):
                block(b0 + at, bool(high))
        elif what == "tiptoe":  # mine: half time; the marimba on tiptoe, then a kalimba echoing each step
            groove(b0, bars, "half"), hands(b0, bars, congas=False)
            for i in range(4):
                line(b0 + 8 * i, TIPTOE_BASS), organ(b0 + 8 * i, (53, 57, 63), 7.5, 0.016)
                play(b0 + 8 * i, TIPTOE[i % 2], marimba)
                for b, d, m in notes(b0 + 8 * i, TIPTOE[i % 2]) if i >= 2 else ():
                    if d == 0.5 and b - b0 - 8 * i < 6:
                        kalimba(b + 0.5, m + 12, 0.08)
        elif what == "solo":  # mine: the marimba let loose over his vamp
            groove(b0, bars), vamp_bass(b0, bars), chops(b0, bars), hands(b0, bars), scratch(b0, bars)
            play(b0, SOLO, marimba)
            for at in (15, 31):
                brass(b0 + at, PING), brass(b0 + at + 0.5, PING)
        b0 += 4 * bars

    # ---- the mix: dry (the smallest of rooms, so headphones don't hear a void) ----
    levels = {"kick": 0.78, "snare": 1.5, "hat": 1.75, "wood": 2.0, "bass": 1.5, "marimba": 3.3, "kalimba": 3.0, "clav": 3.1, "swoop": 1.6,
              "shaker": 4.0, "clap": 1.0, "conga": 0.6, "organ": 1.6, "brass": 1.25, "steel": 1.2}
    return x.mixdown(levels, lowpass=11000, room=0.05, room_s=0.3)


def main(out: str) -> None:
    write_wav(out, render())


if __name__ == "__main__":
    main(sys.argv[1])
