"""Song AS (Eric, Dec 18): the Holiday Dungeon's walking music, the second version: a loop of 2:49. Every sample is
computed (synth.py); nothing in it is recorded.

Song AR is the first version: Eric's tune on a bowed fiddle, built on another assistant's plan for it. While it was
being made he asked for a second: "build this version, but then honestly, just ... disregard a lot of it and just use
the sample like sounds that we've already been using for the other theme, and then just add on it my actual ... a
similar version, but with these other instruments ... take your own approach on it maybe and make it a different,
totally different." And, of the song as a whole: "like how for the Chess Town song, it's more of like a repeatable
sort of ... it's not like boss upbeat music, but it's a nice sound ... the Christmas, like the silver bells".

So here:
  - His: the tune. His three phrases and his hook in octaves, note for note and in his rhythm, at his pace (136):
    PHRASE_1 to PHRASE_3 and HOOK, taken from song_ar.py so they are written down once.
  - From "the other theme" (Santa's, song_aq.py): who plays it. The music box, the crystal bell, the celesta and the
    silver bells take turns with the tune; the glass pad, the tower bell, sonar bells, wind and sleigh bells are
    under it. No fiddle, no drum kit, no snare, no pulsing bass.
  - Mine, and nothing of the plan's: the chords (A minor with its fourth in place of its third, to F; C, D minor
    and G; a hook on D minor and G), the walk (a wooden glockenspiel stepping through each chord in 8ths, a round
    bass, a soft heartbeat with a wood block on 3: half the tune's pace, to walk to), the bells' answer after the
    tune (REPLY), a middle tune grown from his first phrase's rhythm (MIDDLE_1, MIDDLE_2), and the order of it all.
    Near the end his first and third phrases are played together: the third is the first a fifth lower, so the two
    move as one, a fifth apart.

  0:00  the tower bell, the pad, wind; the wooden bars start to walk; a heartbeat and a few low celesta notes from 0:07
  0:14  his tune on the music box: three phrases; silver bells answer (0:35)
  0:42  his hook, twice: the crystal bell in octaves; a music box over it the second time
  0:56  the middle: the beat rests; a low celesta with a tune of its own, silver bells an octave over it from 1:11
  1:25  his tune on the crystal bell, a music box an octave over it; silver bells in its rests and with the answer
  1:53  his hook, twice: crystal bells and silver bells, the tower bell
  2:07  his first and third phrases together (celesta and music box over the crystal bell); then his second
  2:21  his hook once more, on two music boxes; the silver bells' answer
  2:35  the pad and the wooden bars alone, a few notes of the music box; wind, and round to the top
  python3 song_as.py <out.wav>
"""
import sys

import numpy as np

from song_aq import SECOND, second_wave
from song_ar import HOOK, PHRASE_1, PHRASE_2, PHRASE_3  # Eric's tune
from song_r import beats, notes
from synth import SR, Mix, n, write_wav

BARS = 96
BEATS = 4 * BARS
SECS = 169.344  # 2:49, as song AR: its length in samples has only small factors, which keeps the mix's transforms quick
BPM = 60 * BEATS / SECS  # 136.05
S = 60 / BPM  # a beat's seconds

# ---- mine: the bells' answer; the middle's tune; the silver bells in the tune's rests; the music box at the end ----
REPLY = "A5:1 C6:1 F6:2 E6:4 | G5:1 B5:1 E6:2 D6:2 B5:2"
MIDDLE_1 = "A5:1 C6:1 G6:4 F6:1 E6:1 | E6:3 C6:1 G5:4 | F5:1 A5:1 E6:4 D6:1 C6:1 | C6:3 A5:1 E5:4"
MIDDLE_2 = "A5:1 C6:1 G6:4 A6:1 G6:1 | E6:3 D6:1 C6:4 | D6:1 F6:1 A6:4 G6:1 F6:1 | E6:2 D6:2 B5:4"
ANSWERS = ((13, "C6:1 E6:2"), (30, "D6:1 B5:1"), (45, "G5:1 B5:2"))  # (beats into the tune, the notes)
FIRST = "-:20 | A5:2 E5:2 | C6:2 A5:2 | G5:2 B5:2"  # the celesta, an octave down, before the tune comes in
LAST = "-:8 | C6:1 A5:1 E5:6 | -:8 | A5:1 C6:1 E6:2 B5:4"
for _text, _beats in ((REPLY, 16), (MIDDLE_1, 32), (MIDDLE_2, 32), (FIRST, 32), (LAST, 32)):
    assert beats(_text) == _beats, (_text[:24], beats(_text))

# ---- the chords: the bass's root, the pad's four notes (the wooden bars play them an octave up) ----
CH = {"Asus": (45, (45, 52, 55, 62)), "Am": (45, (45, 52, 55, 60)), "F": (41, (41, 48, 52, 57)), "C": (48, (48, 52, 55, 59)),
      "Dm": (50, (50, 53, 57, 60)), "G": (43, (43, 50, 57, 59)), "Em": (40, (40, 47, 55, 62))}
EDGE = [("Asus", 8), ("F", 8), ("Asus", 8), ("F", 4), ("Em", 4)]  # the first eight bars and the last
TUNE_CH = [("Asus", 8), ("F", 8), ("C", 8), ("Dm", 4), ("G", 4), ("Am", 8), ("G", 8), ("F", 8), ("Em", 8)]
HOOK_CH = [("Dm", 8), ("G", 8), ("Dm", 8), ("Em", 8)]
MIDDLE_CH = [("F", 8), ("C", 8), ("Dm", 8), ("Am", 8), ("F", 8), ("C", 8), ("Dm", 8), ("Em", 8)]
BOTH_CH = [("Asus", 8), ("Dm", 8), ("C", 8), ("Dm", 4), ("G", 4)]
END_CH = [("Dm", 8), ("G", 8), ("F", 8), ("Em", 8)]
SONG = EDGE + TUNE_CH + HOOK_CH + MIDDLE_CH + TUNE_CH + HOOK_CH + BOTH_CH + END_CH + EDGE
assert sum(d for _, d in SONG) == BEATS and all(d % 4 == 0 for _, d in SONG)
TUNE_1, HOOK_1, MIDDLE, TUNE_2, HOOK_2, BOTH, END, OUT = 32, 96, 128, 192, 256, 288, 320, 352  # beats
MARKS = [("intro", 0, 8), ("tune1", 8, 20), ("reply1", 20, 24), ("hook1", 24, 32), ("mid1", 32, 40), ("mid2", 40, 48), ("tune2", 48, 60),
         ("reply2", 60, 64), ("hook2", 64, 72), ("both", 72, 80), ("end", 80, 88), ("outro", 88, 96)]  # bars, for measuring

WALK = (0, 2, 1, 2, 3, 2, 1, 2)  # the wooden bars' eight steps through the chord's four notes


def busy(bar: int) -> int:
    """How much of the walk plays in a bar: 0 the pad, the wooden bars and a long bass note (the first four bars, the
    last eight, the middle); 1 a heartbeat too; 2 the walk; 3 the full walk (sleigh bells in 8ths, the bass in
    quarters)."""
    if bar < 4 or bar >= 88 or 32 <= bar < 48:
        return 0
    if bar < 8:
        return 1
    return 3 if 24 <= bar < 32 or 48 <= bar < 72 else 2


def render() -> np.ndarray:
    """The song (stereo, at the mix's own level)."""
    x = Mix(SECS, BEATS, os=2, seed=1220)
    put, sr = x.put, x.sr
    rng = np.random.default_rng(1220)
    tau = 2 * np.pi

    def tail(k, secs=0.01):
        return np.minimum(1, (k - 1 - np.arange(k)) / (secs * sr))

    def hiss(k, rate, hp=0.0):
        hold = max(1, int(sr / rate))
        r = rng.uniform(-1, 1, k // hold + 2)
        if hp:
            r = r[1:] - hp * r[:-1]
        return np.repeat(r, hold)[:k]

    # ---- the walk ----
    def kick(b, vol=0.4):
        """The heartbeat: a soft, low drum."""
        k = int(0.24 * sr)
        t = np.arange(k) / sr
        put("kick", b, np.tanh(1.6 * np.sin(tau * np.cumsum(56 + 140 * np.exp(-t / 0.014)) / sr) * np.exp(-t / 0.09)) * tail(k) * vol)

    def tick(b, vol=0.12, pan=-0.15):
        """A wood block, softly."""
        k = int(0.09 * sr)
        t = np.arange(k) / sr
        put("tick", b, (np.sin(tau * 820 * t) + 0.5 * np.sin(tau * 1310 * t + 1)) * np.exp(-t / 0.018) * np.minimum(1, t / 0.0008) * tail(k) * vol, pan)

    def shake():
        """Sleigh bells shaken once (as Santa's song's, and the game's)."""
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

    def low(b, d, m, vol=0.3):
        """The bass: a round, soft note (its pitch and two overtones that die sooner), plucked and fading."""
        k = x.k(d) + int(0.1 * sr)
        t = np.arange(k) / sr
        ph = tau * x.hz(m) * t
        w = np.sin(ph) + 0.45 * np.sin(2 * ph) * np.exp(-t / 0.5) + 0.25 * np.sin(3 * ph) * np.exp(-t / 0.25)
        put("bass", b, np.tanh(1.3 * w) * np.exp(-t / (0.5 * d * S + 0.25)) * np.minimum(1, t / 0.008) * tail(k, 0.05) * vol)

    # ---- the pad and the bells ----
    GLASS = [1, 0.35, 0.12, 0.2, 0.04, 0.1, 0.02, 0.07]

    def pad(b, d, ms, vol=0.028):
        """The frozen pad: each note twice, a hair apart, one each side; slow to speak, slow to go, a slow shimmer."""
        for j, m in enumerate(ms):
            for side, cents in ((-0.7, -7), (0.7, 6)):
                put("pad", b, x.tone(m + cents / 100, d + 2.5, GLASS, vol * (1.2 if j == 0 else 1.0), attack=0.12, release=1.0, trem=0.14, trem_hz=0.31 + 0.07 * j + (0.05 if side > 0 else 0)), side)

    def chime(b, d, m, vol=0.08, pan=-0.2):
        """The crystal bell: an FM bell, a thinner one an octave over it."""
        put("bell", b, x.bell(m, d + 2.0, vol, 3.5, 2.4, 0.6), pan)
        put("bell", b, x.bell(m + 12, d + 1.0, 0.3 * vol, 4.0, 1.0, 0.3), pan)

    def box(b, d, m, vol=0.08, pan=0.15):
        """The music box."""
        put("box", b, x.struck("box", m) * vol, pan)

    rung = {}

    def ring(kind):
        """Santa's song's struck metal and wood: the silver bells, the celesta, the wooden glockenspiel."""
        def play(b, d, m, vol=0.09, pan=0.2):
            put(kind, b, second_wave(x, kind, m, d, rung) * vol * SECOND[kind][1], pan)
        return play

    silver, celesta, wood = ring("silver"), ring("celesta"), ring("wood")

    def ping(b, m, vol=0.1, pan=0.0):
        """A sonar bell: one clean high note."""
        k = int(1.2 * sr)
        t = np.arange(k) / sr
        f = x.hz(m)
        put("ping", b, np.sin(tau * f * t + 0.6 * np.exp(-t / 0.05) * np.sin(tau * 2 * f * t)) * np.exp(-t / 0.3) * np.minimum(1, t / 0.002) * tail(k) * vol, pan)

    def tower(b, m, vol=0.1):
        """A tower bell: the note, the hum an octave under it, the minor third over it."""
        k = int(5.0 * sr)
        t = np.arange(k) / sr
        f = x.hz(m)
        w = sum(a * np.sin(tau * f * r * t + r) * np.exp(-t / long) for r, a, long in ((0.5, 0.4, 2.2), (1, 1.0, 1.5), (1.19, 0.5, 1.1), (1.5, 0.2, 0.9), (2, 0.5, 0.8), (2.74, 0.22, 0.5), (3.76, 0.1, 0.35)))
        put("tower", b, (w + 0.4 * hiss(k, 8000, 0.5) * np.exp(-t / 0.004)) * np.minimum(1, t / 0.002) * tail(k) * vol)

    def sweep(b, d, f0, f1, f2, vol=0.05, rise=False):
        """Wind: a band of noise whose pitch sweeps, crossing from one side to the other (or, `rise`, growing)."""
        k = x.k(d)
        u = np.linspace(0, 1, k)
        fc = np.where(u < 0.5, f0 * (f1 / f0) ** (u / 0.5), f1 * (f2 / f1) ** ((u - 0.5) / 0.5))
        ph = tau * np.cumsum(fc) / sr
        soft = lambda: np.convolve(rng.normal(0, 1, k + 120), np.ones(120) / 120, "same")[60 : 60 + k]
        w = (soft() * np.cos(ph) + soft() * np.sin(ph)) * 8 * (u**2 if rise else np.sin(np.pi * u) ** 1.2) * tail(k, 0.05) * vol
        put("wind", b, w * (1 - u), -0.9), put("wind", b, w * u, 0.9)

    def line(start, text, play, up=0, **kw):
        for b, d, m in notes(start, text):
            play(b, d, m + up, **kw)

    # ---- the chords and the walk, bar by bar ----
    chord, b = {}, 0
    for name, d in SONG:
        pad(b, d, CH[name][1])
        for bar in range(b // 4, (b + d) // 4):
            chord[bar] = CH[name]
        b += d
    for bar in range(BARS):
        b, level = 4 * bar, busy(bar)
        root, ms = chord[bar]
        resting = MIDDLE <= b < TUNE_2
        for i in range(8):  # the wooden bars (the middle: in quarters)
            if not (resting and i % 2):
                wood(b + i / 2, 0.5, ms[WALK[i]] + 12, 0.05 if i % 4 == 0 else 0.04, 0.45 if i % 2 else -0.45)
        if level <= 1:
            low(b, 4, root, 0.26)
        if level == 1:
            kick(b, 0.36)
        if level >= 2:
            kick(b, 0.4), kick(b + 2.5, 0.3), tick(b + 2, 0.12)
            for i in range(8 if level == 3 else 4):
                at = i / 2 if level == 3 else i
                jingle(b + at, 0.4 if at == 2 else 0.3 if at % 1 == 0 else 0.2, 0.3 if i % 2 == 0 else -0.3)
            for i, (at, up) in enumerate(((0, 0), (1, 7), (2, 12), (3, 7)) if level == 3 else ((0, 0), (2, 7))):
                low(b + at, 1 if level == 3 else 2, root + up, 0.3 if i == 0 else 0.25)

    # ---- the tune ----
    tower(0, 45, 0.1), sweep(0, 16, 600, 3000, 800, 0.06)
    ping(7, n("E6"), 0.09, 0.4), ping(23, n("G6"), 0.09, -0.4)
    line(0, FIRST, celesta, up=-12, vol=0.07, pan=-0.1)
    # His tune on the music box; the silver bells answer.
    for at, text in ((0, PHRASE_1), (16, PHRASE_2), (32, PHRASE_3)):
        line(TUNE_1 + at, text, box, vol=0.1)
    line(TUNE_1 + 48, REPLY, silver)
    # His hook, twice: the crystal bell in octaves; a music box over it the second time.
    for at in (0, 16):
        line(HOOK_1 + at, HOOK, chime, vol=0.07, pan=-0.15), line(HOOK_1 + at, HOOK, chime, up=-12, vol=0.07, pan=0.15)
    line(HOOK_1 + 16, HOOK, box, up=12, vol=0.085)
    # The middle: the celesta's own tune, low (written an octave up); the silver bells an octave over it the second time.
    tower(MIDDLE, 45, 0.08), sweep(MIDDLE, 16, 800, 2600, 1200, 0.05)
    line(MIDDLE, MIDDLE_1, celesta, up=-12, vol=0.088, pan=-0.1)
    line(MIDDLE + 32, MIDDLE_2, celesta, up=-12, vol=0.078, pan=-0.2), line(MIDDLE + 32, MIDDLE_2, silver, vol=0.07, pan=0.2)
    ping(MIDDLE + 14, n("E7"), 0.08, 0.5), ping(MIDDLE + 30, n("G6"), 0.08, -0.5)
    sweep(TUNE_2 - 8, 8, 700, 2600, 6000, 0.05, rise=True)
    # His tune on the crystal bell, a music box an octave over it; silver bells in its rests and with the answer.
    for at, text in ((0, PHRASE_1), (16, PHRASE_2), (32, PHRASE_3)):
        line(TUNE_2 + at, text, chime, vol=0.08), line(TUNE_2 + at, text, box, up=12, vol=0.07)
    for at, text in ANSWERS:
        line(TUNE_2 + at, text, silver, vol=0.075)
    line(TUNE_2 + 48, REPLY, silver, vol=0.068), line(TUNE_2 + 48, REPLY, celesta, up=-12, vol=0.06, pan=-0.2)
    # His hook, twice: crystal bells in octaves, silver bells an octave over them; the tower bell.
    tower(HOOK_2, 45, 0.09)
    for at in (0, 16):
        line(HOOK_2 + at, HOOK, chime, vol=0.07, pan=-0.15), line(HOOK_2 + at, HOOK, chime, up=-12, vol=0.07, pan=0.15)
        line(HOOK_2 + at, HOOK, silver, up=12, vol=0.075)
    # His first and third phrases together (a fifth apart all the way); then his second.
    line(BOTH, PHRASE_1, celesta, vol=0.07, pan=0.2), line(BOTH, PHRASE_1, box, vol=0.06, pan=0.2), line(BOTH, PHRASE_3, chime, vol=0.08, pan=-0.25)
    line(BOTH + 16, PHRASE_2, celesta, vol=0.07, pan=0.2), line(BOTH + 16, PHRASE_2, box, vol=0.06, pan=0.2)
    # His hook once more, on two music boxes; the silver bells' answer.
    line(END, HOOK, box, vol=0.08, pan=0.2), line(END, HOOK, box, up=-12, vol=0.08, pan=-0.2)
    line(END + 16, REPLY, silver)
    # The last eight bars: a few notes of the music box, sonar bells, wind.
    line(OUT, LAST, box, vol=0.07)
    ping(OUT + 5, n("A6"), 0.08, -0.4), ping(OUT + 21, n("E6"), 0.08, 0.4)
    sweep(BEATS - 12, 12, 700, 2600, 5000, 0.05, rise=True)

    # ---- the mix: echoes from side to side, a hall on the bells and the wood ----
    def hall(name, secs, wet):
        bus = x.buses[name]
        k = int(secs * sr)
        t = np.arange(k) / sr
        ir = np.zeros(bus.shape)
        ir[:, :k] = rng.normal(0, 1, (2, k)) * np.exp(-t / (secs / 6.9)) * np.minimum(1, t / 0.02)
        ir /= np.sqrt(np.sum(ir**2, axis=1, keepdims=True))
        f = np.fft.rfftfreq(bus.shape[1], 1 / sr)
        x.buses[name] = bus + wet * np.fft.irfft(np.fft.rfft(bus, axis=1) * np.fft.rfft(ir, axis=1) / (1 + (f / 5000) ** 2) * (f > 200), n=bus.shape[1], axis=1)

    x.echo("bell", 0.75, 0.35, 0.18), x.echo("box", 0.75, 0.24, 0.1), x.echo("silver", 0.75, 0.2, 0.09), x.echo("celesta", 0.75, 0.3, 0.15)
    x.echo("wood", 0.75, 0.2, 0.08), x.echo("ping", 1.5, 0.5, 0.3)
    hall("bell", 2.2, 0.2), hall("celesta", 2.2, 0.2), hall("tower", 3.0, 0.4), hall("ping", 3.5, 0.6), hall("tick", 1.4, 0.3)
    levels = {"bell": 2.3, "box": 2.45, "celesta": 1.0, "silver": 1.35, "wood": 0.8, "pad": 0.8, "bass": 0.56, "kick": 0.7, "tick": 3.2, "sleigh": 1.6,
              "tower": 1.2, "ping": 2.0, "wind": 1.0}
    return x.mixdown(levels, lowpass=9500, room=0.2, room_s=2.2)


def main(out: str) -> None:
    write_wav(out, render())


if __name__ == "__main__":
    main(sys.argv[1])
