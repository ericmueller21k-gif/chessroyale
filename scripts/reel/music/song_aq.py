"""Song AQ (Eric, Dec 18): a winter one, cold and wide: a loop of 2:50. Every sample is computed (synth.py); nothing in
it is recorded.

Eric, with a write-up made with another assistant (a timeline of a reference track, "Late-90s Arctic Ambient Techno /
Sci-Fi Synthwave", then a plan for one like it, note by note): "use this to build the song ... It's gotta be distinct
from Ginger's theme. We're not trying to just recreate that, but it still needs to maintain some form of that holiday
style, instrumentals and kind of tone ... It's got to have its own good, unique. We want some depth to this one too.
Should be about 2 minutes and 45 seconds ... Anywhere between 2 minutes 45 to 3 minutes is fine." He named no boss; the
game's Holiday Dungeon was planned the day before with no music of its own, so this is written to walk through snow to
(docs/decisions/2026-12-17-holiday-dungeon-plan.md on main), with no one character's sounds in it.

What is used and what isn't. The plan carries the reference's own key, its chord loop and note-by-note lines for the
bells, the answering voice and the bass, so by the standing rule (SOUNDS.md: a write-up made from another track gives
a style, never its chords, riffs or tune) they are not used: not G minor, not its four chords, not its named notes or
its bass and breakdown patterns. Used, the style's means: 141 beats a minute; a breakbeat with the snare in a cold
hall and a shaker on every 16th; a bass pulsing in 16ths, its filter snapping shut on each note; a wide glassy pad on
open chords (fifths, ninths, fourths: few thirds); a crystal FM bell with a dotted-8th echo from side to side, sparse
and long; a second voice answering it and then joining it; a fast quiet arpeggio; a breakdown of low pulses, metal
clangs in echo, wind sweeping across and sonar pings; the chords a bar each under the tunes, two bars each before.
And his own asks. Holiday: the shaker is sleigh bells; a music box; a tower bell at the big turns; wind and ice.
Not Ginger's (song_t.py: D minor, a sleigh's trot, hand bells, a hymn, a round, a freeze): another key, pace and
beat, no hand bells, no choir, no round, no freeze, and tunes of other shapes. The answering voice is the square lead
(the plan's is a synth brass: brass tunes have missed three times). Depth: two tunes, and they meet at the end.

Written here: F sharp minor. The first tune's chords sit over a bass that stays on F sharp for two bars before it
moves (F sharp minor with its ninth; E over F sharp; D with its seventh and ninth; B minor and C sharp with its
fourth hanging). The bell's tune opens on a leap of a fifth to a held note. The second tune is a carol of its own in
the same five notes (A, B, C sharp, E, F sharp), first over A major's warm chords on a music box, then, a minor third
up with everything else, over the first tune's cold ones while the square plays the first tune under it.

  0:00  a crash and a tower bell ringing off; the pad, wind, far sleigh bells, sonar chimes, three notes of a music box
  0:14  the beat: kick and snare, sleigh bells on every 16th; the pad's chords two bars each
  0:27  the bass and the fast arpeggio come in
  0:41  the bell's tune, four bars; the square answers, four; then both together
  1:08  everything stops: low pulses, clangs in echo, wind, sonar pings, ice
  1:22  the carol: a music box and the bell over warm chords, the square's long notes under it
  1:49  the low pulses again, the pings closer and closer; a roll and a rise
  2:03  a minor third up: the bell's tune with the square under it; then (2:16) the carol on top and the bell's tune
        on the square under it
  2:30  the bell alone with its tune, over chords stepping back down; the beat thinning
  2:43  clangs closer and closer, a roll, a rise: into the crash at the top
  python3 song_aq.py <out.wav>
"""
import sys

import numpy as np

from song_r import beats, notes
from synth import SR, Mix, n, write_wav

BARS = 100
BEATS = 4 * BARS
SECS = 170.1  # 2:50; its length in samples (8,164,800) has only small factors, which keeps the mix's transforms quick
BPM = 60 * BEATS / SECS  # 141.09
S = 60 / BPM  # a beat's seconds
INTRO, GROOVE, TUNE, BREAK, CAROL, BUILD, FINAL, OUT = (4 * bar for bar in (0, 8, 24, 40, 48, 64, 72, 88))  # beats

# ---- the chords: the bass's note, the pad's notes, the arpeggio's five ----
CH = {
    "i": (30, (54, 61, 68, 73, 76), (66, 73, 80, 81, 85)),  # F sharp minor with its ninth, no third in the pad
    "VII": (30, (54, 59, 64, 68, 71), (64, 71, 78, 80, 83)),  # E over the F sharp
    "VIp": (30, (54, 57, 62, 64, 69, 73), (62, 69, 76, 78, 81)),  # D with its seventh and ninth, still over F sharp
    "VI": (38, (54, 57, 62, 64, 69, 73), (62, 69, 76, 78, 81)),  # the same on its own D
    "iv": (35, (59, 62, 66, 69, 73), (66, 69, 73, 78, 83)),  # B minor with its ninth
    "v": (37, (61, 66, 68, 71), (68, 71, 78, 80, 85)),  # C sharp, its fourth hanging
    # the carol's (A major)
    "IV": (38, (57, 62, 66, 69, 73, 76), (62, 69, 73, 78, 81)),  # D with its seventh and ninth
    "I6": (37, (57, 61, 64, 69, 71), (64, 69, 73, 76, 83)),  # A over C sharp
    "ii": (35, (59, 62, 66, 69, 76), (66, 71, 74, 78, 81)),  # B minor
    "Vs": (40, (59, 64, 69, 71, 76), (64, 69, 71, 76, 81)),  # E, its fourth hanging
    "V": (40, (59, 64, 68, 71, 76), (64, 68, 71, 76, 80)),  # E
    "vi": (30, (54, 61, 68, 69, 73), (66, 73, 80, 81, 85)),  # F sharp minor
    "I64": (40, (57, 64, 69, 73, 76), (64, 69, 73, 76, 81)),  # A over E
    "F": (41, (57, 60, 64, 67, 72, 76), (65, 72, 76, 79, 84)),  # F with its seventh and ninth (the way back down)
}
GROOVE_CH = [("i", 8), ("VII", 8), ("VIp", 8), ("iv", 4), ("v", 4)]
TUNE_CH = [("i", 4), ("VII", 4), ("VI", 4), ("iv", 2), ("v", 2)]
CAROL_CH = [("IV", 4), ("I6", 4), ("ii", 4), ("Vs", 2), ("V", 2), ("IV", 4), ("I6", 4), ("ii", 4), ("V", 4),
            ("vi", 4), ("IV", 4), ("I64", 4), ("Vs", 4), ("IV", 4), ("I6", 4), ("iv", 4), ("v", 4)]
# Where each chord is: (beat, beats, name, half steps up).
PLAN, _b = [], 0
for _part, _shift in ([("i", 16), ("VII", 8), ("v", 8)], 0), (GROOVE_CH * 2, 0), (TUNE_CH * 4, 0), ([("-", 32)], 0), (CAROL_CH, 0), \
        ([("-", 8), ("i", 8), ("Vs", 16)], 0), (TUNE_CH * 4, 3), ([("i", 8)], 3), ([("F", 8), ("VI", 8), ("iv", 8), ("v", 16)], 0):
    for _name, _d in _part:
        PLAN.append((_b, _d, _name, _shift))
        _b += _d
assert _b == BEATS

# ---- the lines ----
# The bell's tune: a leap of a fifth to a held note; the same leap going on up; and down to the second, left hanging.
CALL = "F#5:1 C#6:2.5 B5:.5 | G#5:1.5 B5:.5 E5:2 | F#5:1 C#6:1.5 E6:1.5 | C#6:1 B5:1 G#5:2"
CALL_LOW = "C#5:1 A5:2.5 G#5:.5 | E5:1.5 G#5:.5 B4:2 | D5:1 A5:1.5 C#6:1.5 | A5:1 F#5:1 E5:2"  # the square under it
# The square's answer, climbing; and the second time, higher and home.
ANSWER = "C#5:.5 E5:.5 F#5:1 A5:1.5 G#5:.5 | B5:1.5 A5:.5 G#5:1 E5:1 | F#5:.5 A5:.5 C#6:1 D6:1.5 C#6:.5 | B5:1 C#6:1 F#6:2"
ANSWER_2 = "C#5:.5 E5:.5 F#5:1 A5:1.5 G#5:.5 | B5:1.5 C#6:.5 E6:1 C#6:1 | F#6:1.5 E6:.5 C#6:1 A5:1 | B5:1 G#5:1 F#5:2"
OVER = "C#6:4 | B5:2 E6:2 | F#6:3 C#6:1 | B5:1 G#5:1 F#5:2"  # the bell's long notes over the answer
# The carol, four phrases, all on A, B, C sharp, E and F sharp; and the square's long notes under each.
CAROL_T = ["A5:1.5 B5:.5 C#6:2 | E6:1 C#6:1 A5:2 | B5:1.5 A5:.5 F#5:1 A5:1 | B5:3 -:1",
           "A5:1.5 B5:.5 C#6:2 | E6:1 F#6:1 E6:2 | C#6:1.5 B5:.5 A5:1 F#5:1 | E5:2 G#5:2",
           "C#6:2 A5:1 C#6:1 | F#6:2.5 E6:.5 C#6:1 | E6:1.5 C#6:.5 A5:2 | B5:2 A5:1 B5:1",
           "A5:1.5 B5:.5 C#6:2 | E6:1 C#6:1 A5:2 | F#5:1 A5:1 B5:1 C#6:1 | C#6:4"]
CAROL_U = ["F#5:4 | E5:4 | D5:2 F#5:2 | E5:3 -:1", "F#5:4 | E5:2 A5:2 | F#5:2 D5:2 | B4:2 E5:2",
           "A5:4 | A5:2.5 F#5:1.5 | E5:4 | E5:2 D5:2", "F#5:4 | E5:4 | D5:2 F#5:2 | G#5:4"]
CAROL_END = "A5:1.5 B5:.5 C#6:2 | E6:1 F#6:1 E6:2 | C#6:1.5 B5:.5 A5:1 F#5:1 | F#5:1 A5:1 C#6:2"  # the last time, coming home
for _text in (CALL, CALL_LOW, ANSWER, ANSWER_2, OVER, CAROL_END, *CAROL_T, *CAROL_U):
    assert beats(_text) == 16, (_text[:24], beats(_text))

# ---- the patterns (a 16th a step) ----
KICKS, SNARES = (0, 7, 10), (4, 12)
BASS = (0, 0, 12, 0, 0, 12, 0, 10, 0, 0, 12, 0, 7, 12, 0, 12)  # half steps over the chord's bass note
ARP = (0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 1, 3, 2, 4, 3, 1)
PULSE = ((0, 0), (3, 0), (6, 0), (10, 12), (12, 7), (14, 10), (16, 0), (19, 0), (22, 0), (24, 3), (27, 5), (30, 7))  # the breakdown's two bars: step, half steps over F sharp


# The voice that answers the bell and then plays under it. The first go's was the square lead; Eric: "more of like a
# synth, like classic video game ... that's got to go ... more bell sound, more like whimsical ... even a piano ...
# almost like bell, like a jingle bell, the piano, maybe even a glockenspiel, but more like almost like a wooden one
# ... maybe just like a few originals". So it can be any of these, for him to pick by ear: how long each rings on
# after its note is let go, and how loud it is made so that all sit where the square did (measured on the answer).
SECOND = {"square": (0.0, 1.0), "piano": (0.9, 1.8), "toy": (1.0, 1.33), "celesta": (1.2, 1.0), "wood": (0.5, 2.0), "silver": (0.9, 2.0), "vibes": (1.2, 1.0)}


def second_wave(x, kind, m, d, made):
    """One note of that voice, its loudest point 1. "piano": a grand (song_ao.py's: three strings, overtones a little
    sharp, the hammer an eighth along, a felt knock). "toy": a toy piano's metal rod (its overtones far up and off the
    note) and the key's clack. "celesta": a metal bar under a felt hammer, nearly all its own note. "wood": a wooden
    glockenspiel's bar, its second overtone tuned a twelfth up, a hard mallet, quick to die. "silver": a small silver
    bell struck twice close together, as a sleigh bell's pellet does, its overtones bright and not agreeing. "vibes":
    a vibraphone's bar, its motor turning (synth.py's)."""
    if kind == "square":
        return x.chip(m, d, 1.0)
    if (kind, m) not in made:
        sr, tau = x.sr, 2 * np.pi
        k = int((4.0 if kind == "piano" else 2.5) * sr)
        t = np.arange(k) / sr
        f0 = x.hz(m)
        gen = np.random.default_rng(2000 + int(m))
        far = (523 / f0) ** 0.35  # a low note rings longer

        def ring(rows):
            return sum(a * np.sin(tau * f0 * r * t + 1.7 * i) * np.exp(-t / (long * far)) for i, (r, a, long) in enumerate(rows) if f0 * r < 0.45 * SR)

        def knock(secs, cut):
            size = max(2, int(sr / cut / 2))
            soft = np.convolve(gen.uniform(-1, 1, k + 2 * size), np.ones(size) / size, "same")[size : size + k]
            return soft / (np.sqrt(np.mean(soft**2)) + 1e-9) * 0.5 * np.exp(-t / secs)

        if kind == "piano":
            h = np.arange(1, int(np.clip(11000 / f0, 3, 40)) + 1)
            sharp = np.sqrt(1 + min(0.006, 0.00028 * (f0 / 262) ** 1.3) * h * h)
            loud = np.exp(-h * f0 / 2600) / h * (0.35 + 0.65 * np.abs(np.sin(np.pi * h / 8.3)))
            last = 2.0 * (262 / f0) ** 0.6 / (1 + 0.12 * (h - 1))
            fall = 0.6 * np.exp(-np.outer(5 / last, t)) + 0.4 * np.exp(-np.outer(1 / last, t))
            w = np.zeros(k)
            for off, share in ((0.0, 1.0), (-0.4, 0.7), (0.6, 0.5)):
                w += share * (loud[:, None] * np.sin(np.outer(h * sharp, tau * f0 * 2 ** (off / 1200) * t) + (1.9 * h)[:, None]) * fall).sum(axis=0)
            w = w / np.abs(w).max() + 0.16 * knock(0.008, 1800) + 0.06 * np.sin(tau * (70 + f0 / 6) * t) * np.exp(-t / 0.02)
        elif kind == "toy":
            w = ring([(1, 1.0, 0.8), (2.0, 0.1, 0.35), (6.27, 0.25, 0.1), (17.5, 0.05, 0.025)]) + 0.25 * knock(0.004, 5000)
        elif kind == "celesta":
            w = ring([(1, 1.0, 1.1), (2.76, 0.12, 0.14), (5.4, 0.04, 0.05)]) + 0.1 * knock(0.006, 1500)
        elif kind == "wood":
            w = ring([(1, 1.0, 0.26), (3, 0.4, 0.07), (6.1, 0.14, 0.025)]) + 0.3 * knock(0.004, 3500)
        elif kind == "silver":
            one = ring([(1, 1.0, 0.45), (2.0, 0.5, 0.3), (2.76, 0.4, 0.22), (4.1, 0.28, 0.14), (5.4, 0.22, 0.09), (8.9, 0.1, 0.05)]) * np.minimum(1, t / 0.001)
            late = int(0.022 * sr)
            w = one + 0.2 * knock(0.003, 9000)
            w[late:] += 0.6 * one[:-late]
        else:
            w = np.pad(x.struck("vibes", m), (0, 0))[:k]
        made[(kind, m)] = w / np.abs(w).max() * np.minimum(1, np.arange(len(w)) / (0.0015 * sr))
    w = made[(kind, m)]
    k = min(len(w), x.k(d) + int(SECOND[kind][0] * x.sr))
    return w[:k] * np.minimum(1, (k - 1 - np.arange(k)) / (0.25 * x.sr))


def render(voice: str = "square") -> np.ndarray:
    """The song (stereo, at the mix's own level). `voice`: which of SECOND answers the bell."""
    x = Mix(SECS, BEATS, os=2, seed=1218)
    put, sr = x.put, x.sr
    rng = np.random.default_rng(1218)
    tau = 2 * np.pi

    def tail(k, secs=0.01):
        return np.minimum(1, (k - 1 - np.arange(k)) / (secs * sr))

    def hiss(k, rate, hp=0.0):
        hold = max(1, int(sr / rate))
        r = rng.uniform(-1, 1, k // hold + 2)
        if hp:
            r = r[1:] - hp * r[:-1]
        return np.repeat(r, hold)[:k]

    # ---- the kit ----
    def kick(b, vol=0.5, deep=False):
        k = int((0.4 if deep else 0.26) * sr)
        t = np.arange(k) / sr
        w = np.tanh(1.8 * np.sin(tau * np.cumsum((50 if deep else 56) + 150 * np.exp(-t / 0.014)) / sr) * np.exp(-t / (0.18 if deep else 0.1)))
        put("kick", b, w * tail(k) * vol)

    def snare(b, vol=0.26):
        k = int(0.24 * sr)
        t = np.arange(k) / sr
        body = np.sin(tau * np.cumsum(185 + 60 * np.exp(-t / 0.012)) / sr) * np.exp(-t / 0.045)
        gate = np.minimum(1, np.maximum(0, (0.2 - t) / 0.03))
        put("snare", b, (0.8 * body + 0.9 * hiss(k, 9000, 0.5) * np.exp(-t / 0.13)) * gate * vol, 0.05)

    def tom(b, m, vol=0.35):
        k = int(0.32 * sr)
        t = np.arange(k) / sr
        put("toms", b, np.sin(tau * np.cumsum(x.hz(m) * (1 + 0.5 * np.exp(-t / 0.03))) / sr) * np.exp(-t / 0.11) * tail(k) * vol, 0.35 if m > 45 else -0.35)

    def shake():
        """Sleigh bells shaken once: four small metal strikes that don't agree, and a shimmer (as the game's are made)."""
        k = int(0.2 * sr)
        t = np.arange(k) / sr
        w = np.zeros(k)
        for _ in range(4):
            t0, f, a = rng.uniform(0, 0.02), rng.uniform(2300, 3300), rng.uniform(0.6, 1.0)
            age = np.maximum(0, t - t0)
            w += (t >= t0) * a * np.exp(-age / 0.045) * (np.sin(tau * f * age) + 0.6 * np.sin(tau * f * 1.51 * age) + 0.35 * np.sin(tau * f * 2.37 * age))
        return (0.07 * w + 0.12 * hiss(k, 16000, 0.9) * np.exp(-t / 0.045)) * tail(k)

    shakes = [shake() for _ in range(8)]

    def jingle(b, vol=0.5, pan=0.25):
        put("sleigh", b, shakes[rng.integers(0, 8)] * vol, pan)

    def beat(bar, vol=1.0, ghost=True, light=False):
        """A bar of the breakbeat: the kick on 1, the 16th before 3 and the 8th after it; the snare on 2 and 4; a soft
        one before the bar line in every other bar; sleigh bells on every 16th, the 8ths a little harder."""
        b = 4 * bar
        for i in KICKS if not light else (0, 10):
            kick(b + i / 4, (0.5 if i == 0 else 0.4) * vol)
        for i in SNARES if not light else (12,):
            snare(b + i / 4, 0.26 * vol)
        if ghost and bar % 2:
            snare(b + 3.75, 0.08 * vol)
        for i in range(16):
            jingle(b + i / 4, (0.5 if i % 4 == 0 else 0.36 if i % 2 == 0 else 0.24) * vol, 0.3 if i % 2 == 0 else -0.3)

    def roll(b, length, v0=0.05, v1=0.26):
        count = int(length * 4)
        for i in range(count):
            snare(b + i / 4, v0 + (v1 - v0) * i / (count - 1))

    # ---- the low end ----
    lows = {}

    def zap(m, long, hard):
        """The bass's note: a sawtooth whose filter snaps shut (it rings at its edge as it goes)."""
        key = (m, long, hard)
        if key not in lows:
            k = x.k(long)
            t = np.arange(k) / sr
            f0 = x.hz(m)
            cut = 300 + (2400 if hard else 1500) * np.exp(-t / 0.03)
            w = np.zeros(k)
            for h in range(1, int(5000 / f0) + 1):
                fh = h * f0
                w += (1 / np.sqrt(1 + (fh / cut) ** 4) + 0.9 * np.exp(-((np.log2(fh / cut)) / 0.22) ** 2)) / h * np.sin(tau * fh * t + 0.3 * h)
            lows[key] = np.tanh(1.4 * w) * np.minimum(1, t / 0.003) * tail(k, 0.012)
        return lows[key]

    def bass_bar(b, d, root, vol=0.3):
        for i in range(int(d * 4)):
            step = BASS[(int(b * 4) + i) % 16]
            put("bass", b + i / 4, zap(root + step, 0.24, step != 0) * vol * (1.0 if step == 0 else 0.85))

    def sub(b, m, d=0.6, vol=0.4):
        """A low round pulse (the breakdowns')."""
        k = x.k(d)
        t = np.arange(k) / sr
        ph = tau * x.hz(m) * t
        put("sub", b, np.tanh(1.5 * (np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph))) * np.exp(-t / 0.25) * np.minimum(1, t / 0.006) * tail(k, 0.03) * vol)

    def pulses(bar, root=42, vol=0.4):
        """Two bars of the breakdown's low pulses."""
        for i, up in PULSE:
            sub(4 * bar + i / 4, root + up, 0.7, vol * (1.0 if up == 0 else 0.8))

    # ---- the pad, the bells, the leads ----
    GLASS = [1, 0.35, 0.12, 0.2, 0.04, 0.1, 0.02, 0.07]

    def pad(b, d, ms, vol=0.028):
        """The frozen pad: each note twice, a hair apart, one each side; slow to speak, slow to go, a slow shimmer."""
        for j, m in enumerate(ms):
            for side, cents in ((-0.7, -7), (0.7, 6)):
                put("pad", b, x.tone(m + cents / 100, d + 2.5, GLASS, vol * (1.2 if j == 0 else 1.0), attack=0.12, release=1.0, trem=0.14, trem_hz=0.31 + 0.07 * j + (0.05 if side > 0 else 0)), side)

    def chime(b, d, m, vol=0.1, pan=-0.1, bus="bell"):
        """The crystal bell: an FM bell, a thinner one an octave over it."""
        put(bus, b, x.bell(m, d + 2.0, vol, 3.5, 2.4, 0.6), pan)
        put(bus, b, x.bell(m + 12, d + 1.0, 0.3 * vol, 4.0, 1.0, 0.3), pan)

    rung = {}

    def square(b, d, m, vol=0.12, pan=0.2):
        """The answering voice (the square, or whichever of SECOND)."""
        put("square", b, second_wave(x, voice, m, d, rung) * vol * SECOND[voice][1], pan)

    def box(b, m, vol=0.06, pan=0.15):
        put("box", b, x.struck("box", m) * vol, pan)

    def arp(b, d, tones, vol=0.03):
        """The fast pattern: short glassy notes through the chord, a 16th each, side to side."""
        for i in range(int(d * 4)):
            j = ARP[(int(b * 4) + i) % 16]
            put("arp", b + i / 4, x.bell(tones[j], 0.6, vol * (1.2 if i % 4 == 0 else 1.0), 2.0, 1.3, 0.12), 0.5 if i % 2 else -0.5)

    def ping(b, m, vol=0.1, pan=0.0):
        """A sonar ping: one clean high note."""
        k = int(1.2 * sr)
        t = np.arange(k) / sr
        f = x.hz(m)
        put("ping", b, np.sin(tau * f * t + 0.6 * np.exp(-t / 0.05) * np.sin(tau * 2 * f * t)) * np.exp(-t / 0.3) * np.minimum(1, t / 0.002) * tail(k) * vol, pan)

    def clang(b, vol=0.2, pan=0.0, m=74):
        """Metal struck: two tones whose overtones don't agree, and the stick."""
        k = int(0.5 * sr)
        t = np.arange(k) / sr
        f = x.hz(m)
        w = np.sin(tau * f * t + 3.0 * np.exp(-t / 0.08) * np.sin(tau * f * 1.414 * t)) + 0.6 * np.sin(tau * f * 2.76 * t + 2.0 * np.exp(-t / 0.05) * np.sin(tau * f * 3.9 * t))
        put("clang", b, (w * np.exp(-t / 0.09) + 0.5 * hiss(k, 9000, 0.6) * np.exp(-t / 0.006)) * tail(k) * vol, pan)

    def tower(b, m, vol=0.12):
        """A tower bell: the note, the hum an octave under it, the minor third over it."""
        k = int(5.0 * sr)
        t = np.arange(k) / sr
        f = x.hz(m)
        w = sum(a * np.sin(tau * f * r * t + r) * np.exp(-t / long) for r, a, long in ((0.5, 0.4, 2.2), (1, 1.0, 1.5), (1.19, 0.5, 1.1), (1.5, 0.2, 0.9), (2, 0.5, 0.8), (2.74, 0.22, 0.5), (3.76, 0.1, 0.35)))
        put("tower", b, (w + 0.4 * hiss(k, 8000, 0.5) * np.exp(-t / 0.004)) * np.minimum(1, t / 0.002) * tail(k) * vol)

    # ---- air and ice ----
    def sweep(b, d, f0, f1, f2, vol=0.05, rise=False):
        """Wind: a band of noise whose pitch sweeps (from, through, to), crossing from one side to the other; or
        (`rise`) growing all the way."""
        k = x.k(d)
        u = np.linspace(0, 1, k)
        fc = np.where(u < 0.5, f0 * (f1 / f0) ** (u / 0.5), f1 * (f2 / f1) ** ((u - 0.5) / 0.5))
        ph = tau * np.cumsum(fc) / sr
        soft = lambda: np.convolve(rng.normal(0, 1, k + 120), np.ones(120) / 120, "same")[60 : 60 + k]
        w = (soft() * np.cos(ph) + soft() * np.sin(ph)) * 8 * (u**2 if rise else np.sin(np.pi * u) ** 1.2) * tail(k, 0.05) * vol
        put("wind", b, w * (1 - u), -0.9), put("wind", b, w * u, 0.9)

    def crackle(b, vol=0.2, secs=0.4, clicks=14):
        """Ice crackling: sharp clicks over a high glassy ring that fades."""
        k = int((secs + 0.5) * sr)
        t = np.arange(k) / sr
        w = np.zeros(k)
        kk = int(0.012 * sr)
        for _ in range(clicks):
            i = int(rng.uniform(0, secs) * sr)
            w[i : i + kk] += rng.uniform(0.4, 1.0) * hiss(kk, 10000, 0.8) * np.exp(-np.arange(kk) / sr / 0.004)
        glass = np.sin(tau * np.cumsum(3100 + 200 * np.exp(-t / 0.1)) / sr) + 0.6 * np.sin(tau * np.cumsum(4650 + 250 * np.exp(-t / 0.1)) / sr)
        put("ice", b, (1.1 * w + 0.1 * np.exp(-t / 0.14) * glass) * tail(k) * vol, rng.uniform(-0.4, 0.4))

    def crash(b, vol=0.2):
        """The big hit: a crash, a low boom falling, the tower bell."""
        x.crash(b, vol, 0.9, bus="crash")
        k = int(1.6 * sr)
        t = np.arange(k) / sr
        put("boom", b, np.tanh(2 * np.sin(tau * np.cumsum(48 + 70 * np.exp(-t / 0.05)) / sr)) * np.exp(-t / 0.45) * tail(k, 0.05) * 2.5 * vol)

    def line(start, text, play, up=0, **kw):
        for b, d, m in notes(start, text):
            play(b, d, m + up, **kw)

    # ---- the chords' parts: where the pad, the bass and the arpeggio play ----
    for b, d, name, up in PLAN:
        if name == "-":
            continue
        low, ms, tones = CH[name]
        bar = b / 4
        quiet = b < GROOVE or BUILD <= b < FINAL
        pad(b, d, [m + up for m in ms], 0.022 if quiet else 0.028)
        if GROOVE + 32 <= b < BREAK or CAROL <= b < BUILD or FINAL <= b < OUT + 32:
            bass_bar(b, d, low + 12 + up, 0.3)  # an octave over the chord's own low note: F sharp at 92 Hz, where a phone still has it
            arp(b, d, [m + up for m in tones], 0.024 if b < TUNE else 0.03)

    # ---- 0:00 the top: the crash rings off; wind, far sleigh bells, sonar chimes, the music box ----
    crash(INTRO, 0.2), tower(INTRO, 42, 0.12)
    sweep(INTRO, 16, 500, 1800, 700, 0.05), sweep(INTRO + 16, 16, 700, 2600, 900, 0.045)
    for b, m in ((6, 85), (14, 92), (14.75, 88), (22, 83), (29, 90), (30, 88), (31, 85)):
        ping(INTRO + b, m, 0.1, 0.4 if b % 2 else -0.4)
    for b, m in ((9, 93), (11, 95), (12, 97)):
        box(INTRO + b, m, 0.05)
    for i in range(32):
        jingle(INTRO + 16 + i / 2, 0.1 + 0.008 * i, 0.5)
    for bar in range(4, 8):
        kick(4 * bar, 0.26 + 0.04 * (bar - 4), deep=True), kick(4 * bar + 2, 0.2 + 0.04 * (bar - 4), deep=True)
    sweep(INTRO + 24, 8, 600, 2500, 6000, 0.05, rise=True)
    for i in range(4):
        tom(INTRO + 31 + i / 4, (50, 47, 45, 43)[i], 0.2 + 0.04 * i)

    # ---- 0:14 the beat; 0:41 the tunes ----
    x.crash(GROOVE, 0.14, 0.5, bus="crash")
    for bar in range(8, 40):
        beat(bar, 1.0, ghost=bar >= 16)
        if bar % 8 == 7:  # a turn at each eighth bar
            for i in (13, 14, 15):
                snare(4 * bar + i / 4, 0.1 + 0.03 * (i - 13))
    for b, m in ((GROOVE + 6, 85), (GROOVE + 14.5, 88), (GROOVE + 22, 90), (GROOVE + 30, 85), (GROOVE + 31, 88)):
        ping(b, m, 0.08, 0.4)
    tower(TUNE, 42, 0.09), x.crash(TUNE, 0.14, 0.5, bus="crash")
    line(TUNE, CALL, chime), line(TUNE + 16, ANSWER, square)
    line(TUNE + 32, CALL, chime), line(TUNE + 32, CALL_LOW, square, vol=0.085)
    line(TUNE + 48, ANSWER_2, square), line(TUNE + 48, OVER, chime, vol=0.08)

    # ---- 1:08 the breakdown ----
    def cave(first, bars, pings, clangs=((1.5, -0.6), (3, 0.6))):
        for bar in range(first, first + bars):
            kick(4 * bar, 0.5, deep=True), kick(4 * bar + 2, 0.42, deep=True)
            if (bar - first) % 2 == 0:
                pulses(bar)
            for at, side in clangs:
                clang(4 * bar + at, 0.2, side, 74 if (bar + at) % 2 else 69)
        for b, m in pings:
            ping(4 * first + b, m, 0.12, -0.5 if int(b) % 2 else 0.5)

    cave(40, 8, ((0, 85), (10.5, 92), (16, 90), (16.75, 97), (26, 95)))
    sweep(BREAK, 16, 600, 3200, 800, 0.07), sweep(BREAK + 16, 16, 800, 2800, 1200, 0.06)
    for b in (5, 13.5, 21, 27):
        crackle(BREAK + b, 0.16)
    sweep(BREAK + 24, 8, 800, 3000, 7000, 0.06, rise=True)
    for i, m in enumerate((50, 50, 47, 47, 45, 43, 43, 40)):
        tom(CAROL - 2 + i / 4, m, 0.24 + 0.03 * i)

    # ---- 1:22 the carol ----
    crash(CAROL, 0.15), tower(CAROL, 42, 0.1)  # (F sharp: the bell's own minor third is A, the carol's home)
    for bar in range(48, 64):
        beat(bar, 0.95)
        for i in range(4):  # and the sleigh bells shaken on every beat, as a sleigh's are
            jingle(4 * bar + i, 0.5, -0.5)
    for i, (tune, under) in enumerate(zip(CAROL_T, CAROL_U)):
        for b, d, m in notes(CAROL + 16 * i, tune):
            box(b, m + 12, 0.06), chime(b, d, m, 0.07, pan=-0.2)
        line(CAROL + 16 * i, under, square, vol=0.075)
    roll(CAROL + 62, 2, 0.06, 0.2)

    # ---- 1:49 the pulses again, the pings closing in; the rise ----
    cave(64, 4, [(b, m) for b, m in ((0, 85), (4, 85), (8, 88), (10, 88), (12, 90), (13, 90), (14, 92), (14.5, 92), (15, 95), (15.5, 97))])
    sweep(BUILD, 16, 600, 2400, 900, 0.06)
    for bar in range(68, 72):
        kick(4 * bar, 0.5, deep=True), kick(4 * bar + 2, 0.45, deep=True)
        pulses(bar, 40) if bar % 2 == 0 else None
        for i in range(16):
            jingle(4 * bar + i / 4, 0.14 + 0.03 * (4 * (bar - 68) + i / 4), 0.3 if i % 2 else -0.3)
    sweep(BUILD + 16, 16, 500, 2000, 8000, 0.08, rise=True)
    roll(FINAL - 8, 8, 0.04, 0.28)
    for i, name in enumerate("E5 A5 B5 D6 E6 A6 B6 D7".split()):
        ping(FINAL - 2 + i / 4, n(name), 0.07 + 0.008 * i, -0.5 + i / 7)
    crackle(FINAL - 1, 0.2, 0.6, 22)

    # ---- 2:03 a minor third up: the bell's tune; 2:16 the carol over it ----
    crash(FINAL, 0.22), tower(FINAL, 45, 0.12)
    for bar in range(72, 88):
        beat(bar, 1.0)
        if bar >= 80:
            for i in range(4):
                jingle(4 * bar + i, 0.5, -0.5)
        if bar % 8 == 7:
            for i in (13, 14, 15):
                snare(4 * bar + i / 4, 0.1 + 0.03 * (i - 13))
    line(FINAL, CALL, chime, up=3), line(FINAL, CALL_LOW, square, up=3, vol=0.085)
    line(FINAL + 16, ANSWER, square, up=3), line(FINAL + 16, OVER, chime, up=3, vol=0.08)
    tower(FINAL + 32, 45, 0.1), x.crash(FINAL + 32, 0.16, 0.6, bus="crash")
    for start, tune, under in ((FINAL + 32, CAROL_T[0], CALL), (FINAL + 48, CAROL_END, ANSWER_2)):
        for b, d, m in notes(start, tune):
            box(b, m + 15, 0.055), chime(b, d, m + 3, 0.085, pan=-0.2)
        line(start, under, square, up=3 - 12, vol=0.1)

    # ---- 2:30 the way back down: the bell alone with its tune; 2:43 the clangs closing in ----
    x.crash(OUT, 0.14, 0.6, bus="crash")
    line(OUT, CALL, chime, up=3), line(OUT + 16, CALL, chime)
    for bar in range(88, 96):
        beat(bar, 0.9 if bar < 92 else 0.75, ghost=False, light=bar >= 92)
    for bar in range(96, 100):
        kick(4 * bar, 0.5, deep=True), kick(4 * bar + 2, 0.45, deep=True)
        for i in range(16):
            jingle(4 * bar + i / 4, 0.14 + 0.03 * (4 * (bar - 96) + i / 4), 0.3 if i % 2 else -0.3)
    for i, b in enumerate((0, 2, 4, 6, 8, 9, 10, 11, 12, 12.5, 13, 13.5, 14, 14.5)):
        clang(OUT + 32 + b, 0.14 + 0.008 * i, -0.6 if i % 2 else 0.6, 73 if i % 2 else 68)
    for b, m in ((0, 92), (6, 85), (10, 88)):
        ping(OUT + 32 + b, m, 0.1, 0.4)
    sweep(OUT + 32, 16, 500, 2000, 8000, 0.08, rise=True)
    roll(BEATS - 4, 4, 0.05, 0.28)
    for i, m in enumerate((50, 47, 45, 43)):
        tom(BEATS - 1 + i / 4, m, 0.3 + 0.03 * i)

    # ---- the mix: echoes from side to side, a cold hall on the snare and the metal ----
    def hall(name, secs, wet):
        bus = x.buses[name]
        k = int(secs * sr)
        t = np.arange(k) / sr
        ir = np.zeros(bus.shape)
        ir[:, :k] = rng.normal(0, 1, (2, k)) * np.exp(-t / (secs / 6.9)) * np.minimum(1, t / 0.02)
        ir /= np.sqrt(np.sum(ir**2, axis=1, keepdims=True))
        f = np.fft.rfftfreq(bus.shape[1], 1 / sr)
        x.buses[name] = bus + wet * np.fft.irfft(np.fft.rfft(bus, axis=1) * np.fft.rfft(ir, axis=1) / (1 + (f / 5000) ** 2) * (f > 200), n=bus.shape[1], axis=1)

    x.echo("bell", 0.75, 0.35, 0.18), x.echo("square", 0.75, 0.16, 0.07), x.echo("arp", 0.75, 0.3, 0.14), x.echo("box", 0.75, 0.24, 0.1)
    x.echo("ping", 1.5, 0.5, 0.3), x.echo("clang", 0.75, 0.45, 0.25), x.echo("ice", 1.0, 0.3, 0.12)
    hall("snare", 1.6, 0.3), hall("clang", 2.6, 0.4), hall("ping", 3.5, 0.6), hall("tower", 3.0, 0.4), hall("bell", 2.2, 0.2)
    levels = {"kick": 0.63, "snare": 1.15, "sleigh": 1.15, "toms": 1.3, "crash": 1.5, "boom": 1.0, "bass": 0.5, "sub": 0.55, "pad": 0.8,
              "bell": 1.95, "square": 0.9, "box": 1.8, "arp": 1.85, "ping": 1.4, "clang": 1.4, "tower": 1.2, "wind": 1.0, "ice": 1.6}
    return x.mixdown(levels, lowpass=9500, room=0.2, room_s=2.2)


def main(out: str, voice: str = "square") -> None:
    write_wav(out, render(voice))


if __name__ == "__main__":  # song_aq.py <out.wav> [the answering voice: one of SECOND]
    main(*sys.argv[1:3])
