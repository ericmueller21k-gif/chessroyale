"""Song AW (Eric, Dec 27): a neon bio-lab chase, a loop of 2:42. His own plan ("Hyper-Kinetic Neon Bio-Lab Techno-Rock &
Playful Arcade Jazz-Fusion", "architect and generate an original, seamless looping" track), with "make the song 2:45 +-
15s or so". It is his to give, so bars 1-52 are the plan, part for part (SOUNDS.md, "stick to the script"):
  - 160 beats a minute, four in a bar, 16ths dead on the grid; A minor and C major.
  - Its patches: short string-and-brass stabs (5 ms on, 110 ms to die); a nasal FM lead (1:2 and 1:3, a click on the
    front, a 6 Hz vibrato on held notes); a rubber FM bass with octave pops cut at 55 ms; a glassy electric piano; a
    quiet 16th sparkle; a gated snare, a kick on every beat, 16th hats, crashes on the drops.
  - Every note it names, where it names it: the riff's stabs and bass, the trill, the four rising stabs, the main tune
    over Dm7 G9 Cmaj7 Fmaj7 Bm7b5 E7#9 Am7, its second pass with a voice a third under and E6 D6 C6 B5 in bar 22, the
    bridge's chords and bass, the climb A5 B5 C6 D6 E6 over Abmaj7 and E7sus4, the last pass, the two-beat pickup.
Where the plan leaves a gap, the calls are:
  - the riff's bass is written as four notes a bar (bars 3-4 and 7-8 are barred that way), so they are the beats, and
    the patch's octave pop is on every "and" between them; the stabs' rhythm in bars 3, 4 and 7; the stabs' chords in
    bar 8 under the four rising notes; the lead's short answers in bars 25-32; the electric piano before bar 37;
  - the pickup is the loop's last two beats, so the file starts on it: the roll is the first thing heard, and bar 1's
    hit lands 0.75 s in.
Its 52 bars are 1:18. Of the last plan he turned down a minute that only goes round ("I want it to be longer and not
loop so might need your help coming up with more") and asked for "more instruments and layering", so bars 53-108 are
the plan's own sections gone round again and changed (all of it written here, original):
  - the riff with its last stab held back; a second tune, on glass mallets, made of a figure five 8ths long that lands
    somewhere new in the bar each time, over the same chords; then the two tunes at once;
  - the bridge at half pace with an electric piano solo; its climb turns at the last bar (G7 where E7 was);
  - the main tune a minor third up (C minor), whose last bar turns to an A7 that brings it home, then in A minor with everything
    in; four bars where the band slips away before the pickup.
Two more to hear (Eric, Dec 27): "a piano is the main instrument ... in the whole song", and "an old video game kind of
synth sound". `voice` "piano" (a grand, struck hard) or "chip" (the old consoles' square lead) plays every line the
lead has, the voice under it and the riff's stabs: he said "that first one that kind of comes in", which is the stabs
at 0:01 or the lead at 0:13, so both. The notes, their lengths and every other part are the first version's.
  python3 song_aw.py <out.wav> [reed|piano|chip] [bus,bus...]   (with buses: only those, to measure one voice by itself)

  pickup         0:00  the roll
  bars   1-8     0:01  the riff
  bars   9-24    0:13  the main tune; again with the second voice, the sparkle, the high turn
  bars  25-32    0:37  the riff, the lead answering
  bars  33-44    0:49  the bridge: bass and electric piano; the climb over a roll
  bars  45-52    1:07  the main tune, everything the plan has
  bars  53-60    1:19  the riff again, stripped, then full; the fourth stab never comes
  bars  61-76    1:31  the second tune; the two together
  bars  77-88    1:55  the bridge at half pace, the solo; the climb, turned
  bars  89-104   2:13  the main tune in C minor, then home with everything
  bars 105-108   2:37  the band slips away; the pickup
"""
import sys

import numpy as np

from synth import Mix, n, write_wav

BPM, BARS, PICKUP = 160, 108, 2
BEATS = 4 * BARS
SECS = BEATS * 60 / BPM  # 162 s
bar0 = lambda bar: PICKUP + 4 * (bar - 1)  # the beat a bar (from 1) starts at; the file opens on the pickup's two

# ---- the chords: the pads' and the electric piano's notes, and the names the sparkle picks from ----
GRID = {
    "Dm7": ("F3 A3 C4 E4", "D F A C"), "G9": ("F3 A3 B3 D4", "G B D F"), "Cmaj7": ("E3 G3 B3 D4", "C E G B"), "Fmaj7": ("E3 G3 A3 C4", "F A C E"),
    "Bm7b5": ("F3 A3 B3 D4", "B D F A"), "E7#9": ("E3 G#3 D4 G4", "E G# B D"), "Am7": ("G3 B3 C4 E4", "A C E G"), "A7b9": ("G3 Bb3 C#4 E4", "A C# E G"),
    "G6": ("G3 B3 D4 E4", "G B D E"),
    # the bridge, an electric piano's hand higher
    "Dm9": ("F3 C4 E4 A4", "D F A C E"), "G13": ("F3 B3 E4 A4", "G B D F E"), "Fmaj9": ("A3 E4 G4 C5", "F A C E G"), "Em7": ("G3 D4 E4 B4", "E G B D"),
    "Abmaj7": ("G3 C4 Eb4 G4", "Ab C Eb G"), "E7sus4": ("A3 B3 D4 E4", "E A B D"), "G7sus4": ("F3 C4 D4 G4", "G C D F"), "G7#9": ("F3 B3 D4 Bb4", "G B D F"),
}
CIRCLE = "Dm7 G9 Cmaj7 Fmaj7 Bm7b5 E7#9 Am7".split()
RIFF = "Am7 Am7 Fmaj7 G6 Am7 Am7 Dm7 E7#9".split()

# ---- the lines. Lengths in beats; .25 is a 16th. After a length: ' cut short, _ joined to the next, > leaned on, , soft ----
TUNE_TO_13 = (
    "A5:.5'> F5:.5' D5:1 E5:.5_ F5:.5' A5:1> | B5:1.5> A5:.5' G5:1 F5:.5_ E5:.5' | G5:.5'> E5:.5' C5:1 D5:.5_ E5:.5' G5:1> | "
    "A5:1.5> G5:.5' F5:1 E5:.5_ D5:.5' | F5:1> D5:.5' B4:.5' D5:1 F5:1> | "
)
TUNE_END = "A5:2> G5:.5' E5:.5' D5:.5_ C5:.5' | E5:1 G5:1 A5:1> -:1"
TUNE = TUNE_TO_13 + "G#5:.5'> B5:.5' D6:1> C6:.5_ B5:.5' G#5:1 | " + TUNE_END
TUNE_HIGH = TUNE_TO_13 + "G#5:.5'> B5:.5' E6:1> D6:.5_ C6:.5' B5:1 | " + TUNE_END  # bar 22: up to E6, D6 C6 B5 down
UNDER = (  # the second voice: a third below, a fourth where the third is outside the chord
    "F5:.5' D5:.5' A4:1 C5:.5_ D5:.5' F5:1 | G5:1.5 F5:.5' D5:1 D5:.5_ C5:.5' | E5:.5' C5:.5' G4:1 B4:.5_ C5:.5' E5:1 | "
    "F5:1.5 E5:.5' C5:1 C5:.5_ A4:.5' | D5:1 B4:.5' F4:.5' B4:1 D5:1 | E5:.5' G#5:.5' B5:1 {} G#5:.5' E5:1 | E5:2 E5:.5' C5:.5' B4:.5_ A4:.5' | C5:1 E5:1 E5:1 -:1"
)
UNDER_TUNE, UNDER_HIGH = UNDER.format("A5:.5_"), UNDER.format("B5:.5_").replace("G#5:.5' E5:1 | E5:2", "A5:.5' G#5:1 | E5:2")

# The second tune (mine): a figure of two short notes, a long one and a rest, five 8ths long, so it starts somewhere
# new in the bar each time (beats 0, 2.5, 5, 7.5, 10, 12.5); then an answer that leaps. SHADE: the same idea an octave
# lower, moving where the main tune holds, to go under it.
GLASS = (
    "D5:.5 F5:.5 C6:1> -:.5 A5:.5 G5:.5 B5:1> -:.5 D5:.5 F5:.5 A5:1> -:.5 G5:.5 E5:.5 B5:1> -:.5 C5:.5 E5:.5 G5:1> -:.5 A5:.5 G5:.5 C6:1> -:.5 E5:.5 F5:.5 | "
    "A5:.75> F5:.75 D5:.5 -:.5 B4:.5 D5:.5 F5:.5 | E5:.5 G#5:.5 D6:1> -:.5 B5:.5 G5:.5 G#5:.5 | A5:1.5> C6:.5 -:.5 E5:.5 G5:1 | A5:.5 -:.5 E5:.5 G5:.5 C#6:.5> Bb5:.5 G5:.5 E5:.5"
)
SHADE = (
    "D4:.5 F4:.5 A4:1> -:.5 A4:.5 C5:.5 D5:1> -:.5 D4:.5 F4:.5 B4:1> -:.5 G4:.5 E4:.5 G4:1> -:.5 B4:.5 G4:.5 E4:1> -:.5 F4:.5 C5:.5 A4:1> -:.5 C5:.5 B4:.5 | "
    "A4:.75> F4:.75 D4:.5 -:.5 F4:.5 A4:.5 B4:.5 | E4:.5 G#4:.5 B4:1> -:.5 D5:.5 B4:.5 G#4:.5 | C5:1.5> E5:.5 -:.5 G4:.5 A4:1 | C5:.5 -:.5 E5:.5> C5:.5 G4:.5 E4:.5 -:1"
)
# The electric piano's solo (mine), over Dm9 Dm9 G13 G13 Fmaj9 Em7 Dm9 G13: leaps, rests, notes held over the bar line.
SOLO = (
    "-:.5 F5:.5 A5:.75> C6:.75 -:.5 A5:.5 G5:.5 | F5:.75> D5:.25 E5:1 -:2 | -:1 E6:.75> D6:.25 B5:.5 -:.5 A5:.5 F5:.5 | G5:1.5> -:.5 D5:.5 F5:.5 A5:.5 B5:.5 | "
    "C6:1.25> A5:.25 G5:.5 -:.5 E5:.5 G5:.5 A5:.5 | B5:.75> G5:.75 E5:.5 -:1 D5:.5 E5:.5 | F5:.5 -:.25 F5:.25 A5:.5 C6:.75> E6:.75 D6:1 | B5:.5> A5:.5 -:.5 F5:.5 E5:1 -:1"
)
CLIMB, CLIMB_2 = "A5:4 | B5:4 | C6:4 | D6:2 E6:2", "A5:4 | B5:4 | C6:2 Eb6:2 | D6:2 F6:1.5 -:.5"
CLIMB_LOW, CLIMB_2_LOW = "C5:4 | D5:4 | Eb5:4 | A5:2 G#5:2", "C5:4 | D5:4 | Eb5:2 G5:2 | F5:2 B5:1.5 -:.5"
# The lead's answers in the riff (bar, beat in it, what).
QUIPS = ((25, 2, "E5:.25' G5:.25' A5:.5' B5:1>"), (27, 2, "C6:.5'> A5:.25' G5:.25' E5:.5' -:.5"), (28, 2, "-:.25 D5:.25' G5:.25' E5:.25' B5:.5'> A5:.5'"),
         (29, 2, "A5:.25' C6:.25' A5:.5' E5:1>"), (31, 2, "F5:.5'> A5:.25' C6:.25' A5:.5' F5:.5'"))
SLIPS = ((105, 1, "E5:.25' G5:.25' A5:.5'> -:.5 G5:.5'"), (106, 1.5, "C6:.5'> A5:.25' G5:.25' E5:.5'"), (107, .5, "A5:.5' C6:.5'> -:.5 B5:.5' D6:.5'>"))

# ---- the riff: its stabs (beat, notes, length) and its bass (four notes a bar, the beats) ----
STABS = {
    "Am7 1": ((0, "A4 E5", .5), (1, "A4 E5", .25), (1.5, "C5 G5", .5), (3, "B4 E5", 1)),
    "Am7 2": ((.5, "A4 E5", .5), (1.5, "G4 D5", .5), (2.5, "A4 E5", 1), (3.5, "C5 E5", .5)),
    "Fmaj7": ((0, "A4 C5 E5", .5), (1, "A4 C5 E5", .25), (1.5, "A4 C5 E5", .5), (3, "A4 C5 E5", 1)),
    "G6": ((.5, "B4 D5 E5", .5), (1.5, "B4 D5 E5", .5)),
    "Dm7": ((0, "A4 C5 F5", .5), (1, "A4 C5 F5", .25), (1.5, "A4 D5 F5", .5), (3, "A4 C5 F5", 1)),
    "rise": ((0, "E4 G#4 B4", 1), (1, "E4 G#4 C5", 1), (2, "G#4 B4 D5", 1), (3, "G#4 D5 E5", 1)),
}
STAB_BARS = ("Am7 1", "Am7 2", "Fmaj7", "G6", "Am7 1", "Am7 2", "Dm7", "rise")
RIFF_BASS = ("A1 A2 G2 A1", "C2 D2 E2 G2", "F1 F2 F1 F2", "G1 G2 G1 E1", "A1 A2 G2 A1", "C2 D2 E2 G2", "D2 E2 F2 F#2", "E2 G#2 B2 D3")

# ---- the kit, a bar each in 16ths: X hard, x plain, - soft, o an open hat ----
FLOOR = ("X...x...X...x...", "X...x...X.x.x...", "X...x..xX...x...", "X...x...X.x.x..x")
BREAK = ("X.....x...x.....", "X..x......x..x..")
SNARE = ("....X..-.-..X...", "....X..-.-..X..-")
HATS = ("x-o-x-o-x-o-x-o-", "x-o-x-o-x-o-x-oo")
TIGHT = "X-x-X-x-X-x-X-x-"


def parse(start, text):
    """'A5:.5>' -> (beat, beats, midi, marks), one after another from `start`."""
    out, t = [], start
    for tok in text.replace("|", " ").split():
        name, rest = tok.split(":")
        num = rest.rstrip("'_>,")
        if name != "-":
            out.append((t, float(num), n(name), rest[len(num):]))
        t += float(num)
    return out


def size(text):
    return sum(float(tok.split(":")[1].rstrip("'_>,")) for tok in text.replace("|", " ").split())


for _line, _beats in ((TUNE, 32), (TUNE_HIGH, 32), (UNDER_TUNE, 32), (UNDER_HIGH, 32), (GLASS, 32), (SHADE, 32), (SOLO, 32), (CLIMB, 16), (CLIMB_2, 16), (CLIMB_LOW, 16), (CLIMB_2_LOW, 16)):
    assert size(_line) == _beats, (_line[:30], size(_line))


def render(only=None, voice="reed") -> np.ndarray:
    """The song as heard (stereo, at the mix's own level). `only`: the buses to hear, to measure a voice by itself.
    `voice`: what plays the lead's lines and the stabs (the docstring)."""
    x = Mix(SECS, BEATS, seed=404)
    sr, tau, beat_s = x.sr, 2 * np.pi, x.beat_s
    rng = np.random.default_rng(160)  # the noises' dice
    feel = np.random.default_rng(16)  # the hands' dice: how hard each note is struck
    made = {}

    def note(key, make):
        """A note's sound, made once."""
        if key not in made:
            made[key] = make()
        return made[key]

    def clock(secs):
        return np.arange(int(secs * sr)) / sr

    def shut(t, secs=0.006):
        return np.minimum(1, (len(t) - 1 - np.arange(len(t))) / (secs * sr))

    def grain(k, rate, hp=0.0, dice=rng):
        hold = max(1, int(sr / rate))
        r = dice.uniform(-1, 1, k // hold + 2)
        return np.repeat(r[1:] - hp * r[:-1], hold)[:k]

    def hand(vol, spread=0.05, dice=feel):
        return vol * (1 + spread * dice.uniform(-1, 1))

    kicks = []  # when the kick falls, for the others to make room

    # ---- the kit ----
    def kick(b, vol=1.0):
        def make():
            t = clock(0.2)
            w = np.tanh(2.0 * np.sin(tau * np.cumsum(49 + 150 * np.exp(-t / 0.011) + 40 * np.exp(-t / 0.045)) / sr) * np.exp(-t / 0.075))
            return (w + 0.35 * grain(len(t), 9000, 0.5) * np.exp(-t / 0.002)) * shut(t) * 0.5
        kicks.append((b, vol))
        x.put("kick", b, note("kick", make) * hand(vol, 0.03))

    def snare(b, vol=1.0, ghost=False):
        """Gated: a crack, a body, and a burst of room that is shut off."""
        def make():
            t = clock(0.05 if ghost else 0.125)
            body = np.sin(tau * np.cumsum(195 + 110 * np.exp(-t / 0.008)) / sr) * np.exp(-t / 0.032)
            room = grain(len(t), 11000, 0.45) * (np.exp(-t / 0.014) + (0 if ghost else 0.5) * np.exp(-t / 0.16))
            return np.tanh(1.4 * (0.8 * body + 0.75 * room)) * shut(t, 0.012) * 0.3
        x.put("snare", b, note(("snare", ghost, int(feel.integers(4))), make) * hand(vol), 0.04)

    def tom(b, m, vol=1.0, pan=0.0):
        def make():
            t = clock(0.19)
            return (np.sin(tau * np.cumsum(x.hz(m) * (1 + 0.7 * np.exp(-t / 0.018))) / sr) * np.exp(-t / 0.07) + 0.25 * grain(len(t), 7000, 0.4) * np.exp(-t / 0.006)) * shut(t) * 0.4
        x.put("snare", b, note(("tom", m), make) * hand(vol), pan)

    def hat(b, vol=1.0, open_=False, pan=0.25):
        def make():
            t = clock(0.13 if open_ else 0.04)
            ring = sum(np.sign(np.sin(tau * f * t)) for f in (5230, 6470, 7710, 9340)) / 4
            return (0.75 * grain(len(t), 24000, 0.9) + 0.35 * ring) * np.exp(-t / (0.05 if open_ else 0.011)) * shut(t, 0.004) * 0.1
        x.put("hats", b, note(("hat", open_, int(feel.integers(6))), make) * hand(vol, 0.1), pan)

    def shake(b, vol=1.0):
        def make():
            t = clock(0.06)
            return grain(len(t), 16000, 0.8) * np.minimum(1, t / 0.012) * np.exp(-t / 0.02) * shut(t) * 0.07
        x.put("hats", b, note(("shake", int(feel.integers(6))), make) * hand(vol, 0.1), -0.35)

    def clap(b, vol=1.0):
        def make():
            t = clock(0.14)
            hits = sum(np.where(t >= d, np.exp(-(t - d) / (0.05 if d > 0.02 else 0.004)), 0) for d in (0, 0.009, 0.018, 0.027))
            return grain(len(t), 9000, 0.6) * hits * shut(t) * 0.12
        x.put("snare", b, note(("clap", int(feel.integers(3))), make) * hand(vol), -0.2)

    def crash(b, vol=1.0):
        def make():
            t = clock(1.5)
            ring = sum(np.sin(tau * f * t + f) for f in (3170, 4210, 5330, 6890, 8110, 9730)) / 6
            return (grain(len(t), 24000, 0.7) + 0.5 * ring) * (0.6 * np.exp(-t / 0.09) + 0.4 * np.exp(-t / 0.42)) * shut(t, 0.2) * 0.2
        x.put("crash", b, note("crash", make) * vol, -0.15)

    LEVEL = {"X": 1.0, "x": 0.82, "-": 0.3, "o": 0.95}

    def kit(bar, kick_, snare_, hats_, vol=1.0, hats=1.0, shaker=0.0, claps=0.0, upto=16):
        """A bar of the kit from its patterns, up to a 16th (a fill takes the rest)."""
        b = bar0(bar)
        for i in range(upto):
            if kick_[i] != ".":
                kick(b + i / 4, LEVEL[kick_[i]] * vol)
            if snare_[i] != ".":
                snare(b + i / 4, LEVEL[snare_[i]] * vol * (0.8 if snare_[i] == "-" else 1), snare_[i] == "-")
            if hats_[i] != ".":
                hat(b + i / 4, LEVEL[hats_[i]] * hats, hats_[i] == "o")
            if shaker:
                shake(b + i / 4, shaker * (1.0 if i % 4 == 2 else 0.6 if i % 2 == 0 else 0.4))
            if claps and i in (4, 12):
                clap(b + i / 4, claps)

    def fill(b, length, kind=0):
        """16ths on the snare and the toms, falling; the accents off the beat."""
        steps = int(length * 4)
        toms = (57, 57, 53, 53, 48, 48, 43, 43)
        for i in range(steps):
            lean = 1.0 if i % 4 in ((0, 3) if kind == 0 else (0, 2, 3)) else 0.6
            if (i // 2) % 2 == kind % 2:
                snare(b + i / 4, (0.55 + 0.4 * i / steps) * lean)
            else:
                j = int(8 * i / steps)
                tom(b + i / 4, toms[j], (0.75 + 0.25 * i / steps) * lean, 0.45 - 0.13 * j)

    def pickup(b):
        """The two beats before bar 1: eight 16ths, the snare and the toms by turns, swelling."""
        for i, what in enumerate("SSTTSTST"):
            lean = (0.5 + 0.07 * i) * (1.12 if i % 2 == 0 else 1)
            snare(b + i / 4, lean) if what == "S" else tom(b + i / 4, 55 - i, lean * 1.1, 0.4 - 0.1 * i)
        snare(b + 1.875, 0.7)

    # ---- the other two voices for the lead and the stabs ----
    def grand(m, secs, damp):
        """A grand piano's note (song_ao.py's, struck harder): three strings a hair apart, overtones a little sharp, a
        quick first fall and a long ring, the hammer's knock; the damper falls after `secs`."""
        t = clock(secs + damp)
        f0 = x.hz(m)
        h = np.arange(1, int(np.clip(13000 / f0, 3, 36)) + 1)
        sharp = np.sqrt(1 + min(0.006, 0.00028 * (f0 / 262) ** 1.3) * h * h)
        loud = np.exp(-h * f0 / 5200) / h * (0.35 + 0.65 * np.abs(np.sin(np.pi * h / 8.3)))
        ring = 2.0 * (262 / f0) ** 0.6 / (1 + 0.12 * (h - 1))
        fall = 0.6 * np.exp(-np.outer(5 / ring, t)) + 0.4 * np.exp(-np.outer(1 / ring, t))
        w = sum(share * (loud[:, None] * np.sin(np.outer(h * sharp, tau * f0 * 2 ** (off / 1200) * t) + (1.9 * h)[:, None]) * fall).sum(axis=0)
                for off, share in ((0.0, 1.0), (-0.4, 0.7), (0.6, 0.5)))
        knock = grain(len(t), 5000, 0.0, np.random.default_rng(1000 + m)) * np.exp(-t / 0.005) + 0.4 * np.sin(tau * (70 + f0 / 6) * t) * np.exp(-t / 0.02)
        w = w / np.max(np.abs(w)) * np.minimum(1, t / 0.002) + 0.14 * knock
        return w * np.minimum(1, (len(t) - 1 - np.arange(len(t))) / (damp * sr))

    def chip(m, secs, fall=0.2, held=0.6):
        """The old console's square lead (`Mix.chip`: a quarter pulse, a square an octave under it, vibrato on a long
        note), summed from its harmonics up to 15 kHz, so nothing folds back as fizz at this rate."""
        t = clock(secs + 0.008)
        wave = 0.0
        for note_, duty, share in ((m, 0.25, 1.0), (m - 12, 0.5, 0.4)):
            f = x.hz(note_) * (1 + (0.012 if secs >= 0.3 else 0.0) * np.sin(tau * 6 * t) * np.clip((t - 0.12) / 0.15, 0, 1))
            ph = tau * np.cumsum(f) / sr
            for h in range(1, min(40, int(15000 / x.hz(note_))) + 1):
                if abs(level := 4 / (np.pi * h) * np.sin(np.pi * h * duty)) > 1e-6:
                    wave = wave + share * level * np.cos(h * (ph - np.pi * duty))
        return wave * (held + (1 - held) * np.exp(-t / fall)) * np.minimum(1, t / 0.003) * shut(t, 0.008)

    # ---- the patches ----
    def stab(b, names, d, vol=1.0, low=True, bus="stab"):
        """Patch 1: FM brass and sawtooth strings together, on in 5 ms, dying in 110; dead air after it. (A quarter's
        stab is let ring half as long again.) `low`: the same notes an octave under, quieter."""
        ms = [n(c) for c in names.split()]
        fall = 0.11 if d < 0.9 else 0.16

        def make(m):
            t = clock(min(0.62 * d * beat_s + 0.05, 0.27) if d >= 0.5 else 0.1)
            ph = tau * x.hz(m) * t
            brass = np.sin(ph + (0.5 + 2.4 * np.exp(-t / 0.05)) * np.sin(ph) + 0.6 * np.exp(-t / 0.03) * np.sin(2 * ph))
            bow = sum(np.sin(h * ph * 2 ** (c / 1200) + 0.7 * h) / h * (0.3 + 0.7 * np.exp(-t * h / 0.35)) for c in (-9, 8) for h in range(1, 13) if h * x.hz(m) < 11000) / 2
            return (0.6 * brass + 0.55 * bow) * np.minimum(1, t / 0.005) * np.exp(-t / fall) * shut(t, 0.02)

        def other(m):
            secs = min(0.62 * d * beat_s + 0.03, 0.25) if d >= 0.5 else 0.09
            return STAB_LEVEL[voice] * (grand(m, secs, 0.045) if voice == "piano" else chip(m, secs, fall, 0.0))
        if voice != "reed":
            make = other
        lean = hand(vol * (1.15 if b % 1 else 1.05 if (b - PICKUP) % 4 == 0 else 1.0), 0.03)
        for j, m in enumerate(ms):
            side = 0.0 if len(ms) == 1 else -0.45 + 0.9 * j / (len(ms) - 1)
            x.put(bus, b, note(("stab", m, d), lambda: make(m)) * 0.17 * lean / len(ms) ** 0.5, side)
            if low:
                x.put(bus, b, note(("stab", m - 12, d), lambda: make(m - 12)) * 0.085 * lean / len(ms) ** 0.5, -side)

    def hit(b, names="A2 E3 A3 C4 G4 B4", vol=1.0):
        """The whole band's hit (Am9): the stab's notes from low to high, a drum under them."""
        for j, name in enumerate(names.split()):
            m = n(name)

            def make():
                t = clock(0.55)
                ph = tau * x.hz(m) * t
                w = np.sin(ph + (0.4 + 2.6 * np.exp(-t / 0.09)) * np.sin(ph)) + 0.6 * sum(np.sin(h * ph * 1.004 + h) / h for h in range(1, 10))
                return w * np.minimum(1, t / 0.005) * np.exp(-t / 0.17) * shut(t, 0.05)
            x.put("hit", b, note(("hit", m), make) * 0.075 * vol, 0.5 * np.sin(2.1 * j))
        tom(b, 45, 1.1 * vol)

    def reed(b, d, m, gate, vol, slide=0, bus="lead", pan=0.0):
        """Patch 2, the lead: one carrier pushed at twice its pitch and one at three times, a click on the front, a
        6 Hz vibrato once a note is held. The higher the note the duller, so the top never screeches."""
        def make():
            t = clock(d * beat_s * gate + 0.012)
            f = x.hz(m) * 2 ** (-slide * np.exp(-t / 0.012) / 12)
            f = f * (1 + 0.007 * np.sin(tau * 6 * t) * np.clip((t - 0.16) / 0.12, 0, 1))
            ph = tau * np.cumsum(f) / sr
            bite = min(1.15, (660 / x.hz(m)) ** 0.6) * (0.5 + 0.5 * np.exp(-t / 0.08))
            w = 0.6 * np.sin(ph + 2.2 * bite * np.sin(2 * ph)) + 0.5 * np.sin(ph + 1.7 * bite * np.sin(3 * ph + 0.4))
            w += 0.22 * np.sin(ph * 1.0035 + 1.8 * bite * np.sin(2 * ph * 1.0035))
            w += (0.35 * np.sin(tau * 2400 * t) * np.exp(-t / 0.003) + 0.2 * grain(len(t), 12000, 0.5) * np.exp(-t / 0.002))
            return w * np.minimum(1, t / 0.0025) * (0.68 + 0.32 * np.exp(-t / 0.055)) * np.exp(-t / 1.8) * shut(t, 0.012)
        w = note(("reed", m, d, gate, slide), make)  # (made whatever plays, so every other part's dice fall the same)
        secs = d * beat_s * gate
        if voice == "piano":  # (an octave under it, softly, for weight; the damper lets a note ring a little past its length)
            w = note(("grand", m, d, gate), lambda: LEAD_LEVEL[voice] * (grand(m, secs, 0.07) + 0.35 * grand(m - 12, secs, 0.07)))
        elif voice == "chip":
            w = note(("chip", m, d, gate), lambda: LEAD_LEVEL[voice] * chip(m, secs))
        x.put(bus, b, w * 0.17 * vol, pan)

    def say(start, text, voice, vol=1.0, up=0, **kw):
        """A line on a voice: each note's length, weight and joins from its marks and its place in the bar."""
        last = None
        for b, d, m, marks in parse(start, text):
            place = (b - PICKUP) % 4
            lean = (1.08 if place in (0, 2) else 1.0) * (0.84 if (4 * b) % 2 else 1.0) * (1.17 if ">" in marks else 1.0) * (0.8 if "," in marks else 1.0)
            gate = 0.46 if "'" in marks else 1.0 if "_" in marks else 0.94 if d >= 1.5 else 0.84 if d >= 1 else 0.7
            slide = max(-4, min(4, m - last[1])) if last and last[2] and abs(last[0] - b) < 1e-6 else 0
            voice(b, d, m + up, gate, hand(vol * lean, 0.03), slide=slide, **kw)
            last = (b + d, m, "_" in marks)

    def thumb(b, m, d=0.5, vol=1.0, pop=False):
        """Patch 3, the bass: a rubber FM note; `pop`, a string snapped up, cut at 55 ms."""
        def make():
            t = clock(0.055 if pop else min(d * beat_s * 0.86, 0.3))
            f = x.hz(m) * (1 + 0.03 * np.exp(-t / 0.012))
            ph = tau * np.cumsum(f) / sr
            push = (3.4 * np.exp(-t / 0.03) + 0.9) if pop else (3.2 * np.exp(-t / 0.07) + 1.0)
            w = np.sin(ph + push * np.sin(ph)) + (0.5 if pop else 0.3) * np.sin(3 * ph + 0.6 * np.sin(ph)) * np.exp(-t / 0.02)
            w += (0.35 if pop else 0.18) * grain(len(t), 8000, 0.5) * np.exp(-t / 0.003)
            return np.tanh(1.5 * w * np.minimum(1, t / 0.0012) * (0.35 + 0.65 * np.exp(-t / (0.05 if pop else 0.13)))) * shut(t, 0.008)
        x.put("bass", b, note(("thumb", m, d, pop), make) * hand(0.3 * vol * (0.62 if pop else 1.0), 0.04))

    def keys(b, m, secs, vol=1.0, pan=0.0):
        """Patch 4's note: the electric piano, its tine a little glassier, stopped after `secs`."""
        def make():
            w = x.struck("tines", m)[: int((secs + 0.05) * sr)]
            t = np.arange(len(w)) / sr
            return (w + 0.14 * np.sin(tau * 4 * x.hz(m) * t) * np.exp(-t / 0.09)) * shut(t, 0.045)
        x.put("keys", b, note(("keys", m, secs), make) * 0.13 * vol, pan)

    def chop(b, name, vol=1.0, secs=0.11, up=0):
        for j, m in enumerate(GRID[name][0].split()):
            keys(b + 0.004 * j, n(m) + up, secs, hand(vol * 0.62, 0.05), -0.4 + 0.27 * j)

    def solo(b, d, m, gate, vol, slide=0):
        keys(b, m, d * beat_s * min(1.0, gate * 1.15), 1.25 * vol, 0.08)

    def mallet(b, d, m, gate, vol, slide=0, bus="glass", pan=0.0, long=0.28):
        """The second tune's voice: a glass bar. Its overtones are the note's own harmonics, so chords under it stay sweet."""
        def make():
            t = clock(4.2 * long)
            ph = tau * x.hz(m) * t
            w = np.sin(ph + 1.3 * np.exp(-t / 0.05) * np.sin(4 * ph)) + 0.3 * np.sin(2 * ph) * np.exp(-t / 0.16) + 0.12 * np.sin(6 * ph) * np.exp(-t / 0.03)
            return w * np.exp(-t / long) * np.minimum(1, t / 0.0015) * shut(t, 0.03)
        x.put(bus, b, note(("mallet", m, long), make) * 0.16 * vol, pan)

    def flute(b, d, m, gate, vol, slide=0):
        """The riff's trill: a flute and a bell an octave over it."""
        x.put("trill", b, note(("fl", m, d), lambda: x.tone(m, d * 0.8, [1, 0.3, 0.12, 0.04], 1.0, scoop=0.3, scoop_s=0.01, attack=0.008, release=0.02)) * 0.11 * vol, 0.2)
        mallet(b, d, m + 12, 1, 0.28 * vol, bus="trill", pan=-0.2, long=0.12)

    def spark(bar, name, vol=1.0, up=0, thin=False, dice=feel):
        """Patch 5, the sparkle: 16ths with holes in them, a filtered square with a bell on it, side to side."""
        pcs = {(n(c + "4") + up) % 12 for c in GRID[name][1].split()}
        steps = [m for m in range(72, 90) if m % 12 in pcs]
        order = (0, 2, 4, 1, 3, 5, 2, 4) if bar % 2 else (5, 3, 1, 4, 2, 0, 3, 1)
        for i in range(16):
            if i % 8 in ((1, 4, 5, 7) if thin else (3, 6)):
                continue
            m = steps[(order[i % 8] + (1 if i >= 8 else 0)) % len(steps)]

            def make():
                t = clock(0.085)
                ph = tau * x.hz(m) * t
                w = np.sin(ph) + 0.33 * np.sin(3 * ph) + 0.1 * np.sin(5 * ph) + 0.4 * np.sin(2 * ph) * np.exp(-t / 0.02)
                return w * np.minimum(1, t / 0.002) * np.exp(-t / 0.045) * shut(t)
            x.put("spark", bar0(bar) + i / 4, note(("spark", m), make) * hand(0.05 * vol * (1.2 if i % 4 == 2 else 0.85), dice=dice), 0.6 * np.sin(0.85 * i + bar))

    def pad(bar, name, vol=1.0, up=0, start=0, length=4):
        for j, c in enumerate(GRID[name][0].split()):
            m = n(c) + up
            x.put("pad", bar0(bar) + start, note(("pad", m, length), lambda: x.strings(m, length, 1.0, attack=0.05, release=0.12)) * 0.024 * vol, (-0.6, -0.2, 0.2, 0.6)[j])

    def soar(b, d, m, gate, vol, slide=0, low=False):
        """The climb: a driven guitar with brass on it, sliding up into each step."""
        x.put("climb", b, x.drive(m, d * 0.99, 0.075 * vol, vib=0.008, vib_hz=5.0, attack=0.03, top=6500, knee=1300, glide=-2, glide_s=0.045), 0.3 if low else -0.05)
        x.put("climb", b, x.brass(m, d * 0.99, 0.05 * vol, attack=0.02, sustain=0.8), -0.35 if low else 0.1)

    # ---- the basses ----
    def walk(bar, notes_, pops=(), vol=1.0):
        """The riff's bass: the plan's four notes on the beats, each one's octave snapped between them; `pops`: more
        of them, on 16ths."""
        b = bar0(bar)
        for i, name in enumerate(notes_.split()):
            m = n(name)
            thumb(b + i, m, 0.5, (1.1 if i % 2 == 0 else 1.0) * vol)
            thumb(b + i + 0.5, m + 12 if m < 45 else m, 0.5, 1.08 * vol, pop=True)
        for i in pops:
            thumb(b + i / 4, n(notes_.split()[i // 4]) + 12, 0.25, 0.75 * vol, pop=True)

    def low(name, up=0):
        """A chord's bass note, E1 to D#2."""
        pc = n(GRID[name][1].split()[0] + "4") + up
        return 28 + (pc - 28) % 12

    def stride(bar, name, vol=1.0, up=0, turn=None, then=None):
        """The tune's bass: 8ths, root, octave, fifth, octave. The bar's last 8th leans into the next root (`turn`).
        `then`: the root its second half moves to."""
        b, root = bar0(bar), low(name, up)
        fifth = 6 if name == "Bm7b5" else 7
        for i, (over, pop) in enumerate(((0, 0), (12, 1), (fifth, 0), (12, 1), (0, 0), (12, 1), (fifth, 0), (10 if name not in ("Cmaj7", "Fmaj7") else 11, 0))):
            r = then if then is not None and i >= 4 else root
            m = r + over
            if i == 7 and turn is not None:
                m = turn + (1 if turn < r + 5 else -1)
            thumb(b + i / 2, m, 0.5, vol * (1.12 if i in (0, 4) else 0.95), pop=bool(pop))
        if bar % 2 == 0:
            thumb(b + 2.75, (then or root) + 12, 0.25, 0.7 * vol, pop=True)

    def slap(bar, figure, vol=1.0):
        """The bridge's bass: (16th, note, 16ths long; a p for a pop)."""
        for tok in figure.split():
            i, name, d = tok.split(":")
            thumb(bar0(bar) + int(i) / 4, n(name), float(d.rstrip("p") or 1) / 4, vol, pop=d.endswith("p"))

    D_1, D_2 = "0:D2:3 3:D3:p 6:D2:2 8:D2:1 10:D3:p 11:C3:p 12:A2:2 14:C3:1 15:D3:p", "0:D2:2 3:D3:p 5:D3:p 6:F2:2 8:D2:2 11:D3:p 12:C3:1 13:D3:p 14:A2:2"
    G_1, G_2 = "0:G1:2 2:G2:p 4:G2:2 7:G2:p 8:F2:2 10:F3:p 12:E2:2 15:E3:p", "0:G1:3 3:G2:p 4:G2:1 6:G2:p 8:F2:1 9:F3:p 11:F2:1 12:E2:2 14:E3:p"
    F_1, E_1 = "0:F1:3 3:F2:p 6:F1:2 8:F1:1 10:F2:p 11:C2:1 12:F2:2 14:Eb2:1", "0:E1:3 3:E2:p 6:E1:2 8:E2:1 10:E3:p 12:B1:2 14:D2:1 15:E2:p"
    HALF_D, HALF_G = "0:D2:4 6:D3:p 7:C3:p 8:A2:2 11:D3:p 14:F2:2", "0:G1:4 6:G2:p 7:F2:1 8:D2:2 11:G2:p 14:E2:2"

    # ---- the sections ----
    def circle(first, lines, chords=CIRCLE, up=0, last="Am7", split=False, level=1.0, floor=True, pads=1.0, chops=1.0, sparks=0.0, shaker=0.5, claps=0.0, end="fill"):
        """Eight bars of the main tune's chords. `lines`: what is played over them (text, voice, how loud, more).
        `split`: the last chord comes in half way through its bar (at its own pitch, whatever `up` is). `end`: a fill, a pickup's two beats, or nothing."""
        names = chords + [last]
        for j, name in enumerate(names):
            bar = first + j
            later = names[j + 1] if j < 7 else None
            at_end = 12 if j == 7 and end == "fill" else 8 if j == 7 and end == "pickup" else 14 if j == 3 else 16
            kit(bar, FLOOR[j % 4], SNARE[j % 2], HATS[j == 3], level, 0.9, shaker, claps, at_end)
            if j == 3:
                snare(bar0(bar) + 3.5, 0.6 * level), snare(bar0(bar) + 3.75, 0.75 * level)
            stride(bar, name if not split or j < 7 else "Am7", level, up, low(later, up) if later else 38 if last == "A7b9" else None, low(last) if split and j == 7 else None)
            if j == 7 and split:
                pad(bar, "Am7", pads, up, 0, 2), pad(bar, last, pads, 0, 2, 2)
            elif pads:
                pad(bar, name, pads, up)
            if chops:
                for at in (0.5, 1.5, 2.5, 3.25) if j % 2 else (0.5, 1.5, 3.5):
                    turned = split and j == 7 and at >= 2
                    chop(bar0(bar) + at, last if turned else name if not split or j < 7 else "Am7", 1.0 * chops, 0.08, 0 if turned else up)
            if sparks:
                spark(bar, "Am7" if split and j == 7 else name, sparks, up)
        for text, voice, vol, kw in lines:
            say(bar0(first), text, voice, vol, up, **kw)
        b = bar0(first + 7)
        if end == "fill":
            fill(b + 3, 1)
        elif end == "pickup":
            pickup(b + 2)

    def riff(first, stabs=STAB_BARS, trill=True, extra=False, hats=1.0, shaker=0.0, skip=(), vol=1.0):
        """Eight bars of the riff: the stabs, the walking bass, the kick on every beat. `extra`: more fills. `skip`:
        stabs left out, (bar, beat)."""
        for j in range(8):
            bar = first + j
            pops = (() if j < 4 and not extra else (3, 7, 13) if j % 2 == 0 else (5, 11, 15)) if j < 7 else ()
            walk(bar, RIFF_BASS[j], pops)
            stop = 14 if extra and j == 3 else 8 if extra and j == 5 else 16
            kit(bar, FLOOR[(0, 1, 0, 2)[j % 4]] if j < 7 else "X...X...X...X...", SNARE[j % 2] if j < 7 else "....X...X...X-X-", HATS[0], 1.0, hats, shaker, 0, stop)
            if stop == 14:
                snare(bar0(bar) + 3.5, 0.7), snare(bar0(bar) + 3.75, 0.85)
            if stop == 8:
                fill(bar0(bar) + 2, 2, 1)
            for beat, names, d in STABS[stabs[j]]:
                if (j, beat) not in skip:
                    stab(bar0(bar) + beat, names, d, vol)
        if trill:
            say(bar0(first + 3) + 2, "E5:.25 G5:.25 A5:.25 G5:.25 A5:.25 G5:.25 A5:.5>", flute)

    def drop(bar, names="A2 E3 A3 C4 G4 B4", vol=1.0):
        crash(bar0(bar), vol), hit(bar0(bar), names, vol)

    lead = lambda vol=1.0: dict(bus="lead", pan=0.0) if vol else {}
    second = dict(bus="lead2", pan=-0.3)
    ON_D = "D2 A2 F3 A3 C4 E4"

    # The pickup, then the riff (bars 1-8).
    pickup(0)
    drop(1)
    riff(1)

    # The main tune, twice (bars 9-24): the second time with the voice under it, the sparkle, the shaker up.
    crash(bar0(9), 0.8)
    circle(9, [(TUNE, reed, 1.0, lead())], last="A7b9", split=True)
    crash(bar0(17), 0.7)
    circle(17, [(TUNE_HIGH, reed, 1.0, lead()), (UNDER_HIGH, reed, 0.5, second)], sparks=0.4, shaker=0.8, claps=0.5)

    # The riff, answered (bars 25-32).
    drop(25, vol=0.85)
    riff(25, trill=False, extra=True, shaker=0.5, skip=((2, 3), (4, 3), (6, 3)))
    for bar, beat, text in QUIPS:
        say(bar0(bar) + beat, text, reed, 0.95, **lead())

    # The bridge (bars 33-44): a dry pocket; the electric piano; the sparkle; the climb over a roll.
    def pocket(bar, hats=0.8, half=False):
        if half:
            kit(bar, "X.........x.....", "........X......-", TIGHT, 0.9, 0.6 * hats)
        else:
            kit(bar, BREAK[(bar + 1) % 2], ("....X..-.-..X..-", "....X..-....X-..")[(bar + 1) % 2], TIGHT, 0.95, hats)

    added = np.random.default_rng(34)
    for bar, figure, name in zip(range(33, 41), (D_1, D_2, G_1, G_2, F_1, E_1, D_2, G_2), ("Dm9", "Dm9", "G13", "G13", "Fmaj9", "Em7", "Dm9", "G13")):
        pocket(bar)
        slap(bar, figure)
        for at in (0.5, 1.5, 3.0):
            if bar >= 37 or at != 1.5:
                chop(bar0(bar) + at, name, 1.7 if bar >= 37 else 1.3, 0.12 if at < 3 else 0.2)
        if bar >= 36:  # (from 0:53, Eric's mark, after the beat alone; the bars added for him have their own dice, so no other part moves)
            spark(bar, name, 1.1, thin=True, dice=feel if bar >= 39 else added)

    def climb(first, chords, upper, lower, last_bass):
        """Four bars up: the guitar and brass a step a bar, the bass in 8ths then 16ths, a roll of 16ths swelling
        under them (32nds for its last beat)."""
        for j, name in enumerate(chords):
            bar, parts = first + j, name.split(",")
            for i in range(16):
                b = bar0(bar) + i / 4
                gone = j == 3 and i >= (14 if last_bass else 16)
                if not gone and (i % 2 == 0 or j >= 2):
                    thumb(b, low(parts[-1 if i >= 8 else 0]) + (12 if i % 4 == 2 else 0), 0.25 if j >= 2 else 0.5, 0.95 if i % 4 == 0 else 0.7, pop=i % 4 == 2)
                if not gone:
                    u = (16 * j + i) / 64
                    snare(b, (0.16 + 0.75 * u**1.5) * (1.15 if i % 4 == 0 else 1.0 if i % 4 == 3 else 0.8), ghost=u < 0.35)
                    if j == 3 and i >= 12:
                        snare(b + 0.125, 0.6)
                if i % 4 == 0 and not (j == 3 and i >= 8):
                    kick(b, 0.85)
                if i % 2 == 0 and not gone:
                    hat(b, 0.8 if i % 4 == 2 else 0.5, i % 4 == 2 and j >= 2)
            for part, at in zip(parts, (0, 2)):
                pad(bar, part, 0.85 + 0.2 * j, 0, at, 4 / len(parts))
            spark(bar, parts[0], 0.8 + 0.15 * j)
        say(bar0(first), upper, soar, 1.0), say(bar0(first), lower, soar, 0.5, low=True)

    climb(41, ("Fmaj7", "G6", "Abmaj7", "E7sus4,E7#9"), CLIMB, CLIMB_LOW, False)

    # The main tune with everything the plan has (bars 45-52), and its pickup.
    drop(45, ON_D)
    circle(45, [(TUNE_HIGH, reed, 1.06, lead()), (UNDER_HIGH, reed, 0.62, second)], sparks=1.2, shaker=0.9, claps=0.8, pads=1.2, chops=1.1, end="pickup")

    # Round again (bars 53-60): the riff with its band thinned to four bars of bass, kick and claps, the mallets
    # answering; then full; and of the four rising stabs, the last is held back.
    drop(53, vol=0.8)
    for j in range(4):
        bar = 53 + j
        walk(bar, RIFF_BASS[j], (3, 7, 13) if j % 2 == 0 else (5, 11, 15))
        kit(bar, FLOOR[0], "." * 16, "..o...o...o...o.", 1.0, 0.8, 0.6, 1.1, 16 if j < 3 else 12)
        for beat, names, d in STABS[STAB_BARS[j]]:
            stab(bar0(bar) + beat, names, 0.25, 0.6, low=False)
    fill(bar0(56) + 3, 1)
    for bar, beat, text in ((53, 2, "E5:.5 A5:.5 G5:.5 E5:.5"), (54, 3, "C6:.5> A5:.5"), (55, 2, "C5:.5 E5:.5 A5:.5 G5:.5"), (56, 2, "B5:.5> G5:.5")):
        say(bar0(bar) + beat, text, mallet, 0.8)
    for j in range(4, 8):
        bar = 53 + j
        walk(bar, RIFF_BASS[j] if j < 7 else "E2 G#2 B2", (3, 7, 13) if j % 2 == 0 else (5, 11, 15) if j < 7 else ())
        if j < 7:
            kit(bar, FLOOR[j % 4], SNARE[j % 2], HATS[0], 1.0, 1.0, 0.7, 0.6)
        else:
            kit(bar, "X...X...X.......", "....X...X.......", "x-o-x-o-x.......", 1.0, 1.0)
        for beat, names, d in STABS[STAB_BARS[j]]:
            if (j, beat) != (7, 3):
                stab(bar0(bar) + beat, names, d, 1.05)
    say(bar0(57) + 2, "A5:.25' C6:.25' A5:.5' E5:1>", reed, 0.9, **lead())
    say(bar0(60) + 3.5, "A5:.25' B5:.25'", reed, 1.0, **lead())  # (instead of the fourth stab: a beat of nothing, and a wink)

    # The second tune (bars 61-68), then under the first one (bars 69-76).
    crash(bar0(61), 0.75)
    circle(61, [(GLASS, mallet, 1.35, dict(long=0.34))], last="A7b9", split=True, shaker=1.0, claps=0.9, pads=0.9, chops=0.8)
    crash(bar0(69), 0.75)
    circle(69, [(TUNE, reed, 1.0, lead()), (SHADE, mallet, 1.05, dict(pan=0.3, long=0.3))], last="A7b9", split=True, sparks=0.9, shaker=0.9, claps=0.7)

    # The bridge again (bars 77-88): half pace for four bars, the pocket for four, the solo over both; the climb turned.
    crash(bar0(77), 0.6)
    for bar, figure, name in zip(range(77, 85), (HALF_D, HALF_D, HALF_G, HALF_G, F_1, E_1, D_2, G_2), ("Dm9", "Dm9", "G13", "G13", "Fmaj9", "Em7", "Dm9", "G13")):
        pocket(bar, 0.8, half=bar < 81)
        slap(bar, figure)
        pad(bar, name, 0.8 if bar < 81 else 0.6)
        for at in (0.5, 3.0) if bar < 81 else (0.5, 1.5, 3.0):
            chop(bar0(bar) + at, name, 0.6, 0.12)
        spark(bar, name, 0.85, thin=True)
    say(bar0(77), SOLO, solo, 1.25)
    climb(85, ("Fmaj7", "G6", "Abmaj7", "G7sus4,G7#9"), CLIMB_2, CLIMB_2_LOW, True)

    # The main tune a minor third up (bars 89-96; its last bar's G5 Bb5 C6 fit an A7 as they are, which turns it home),
    # then in A minor with the mallets' line, the voice under and the stabs, all of it (bars 97-104).
    drop(89, "F2 C3 Ab3 C4 Eb4 G4")
    circle(89, [(TUNE, reed, 1.0, lead()), (UNDER_TUNE, reed, 0.6, second)], up=3, last="A7b9", split=True, sparks=1.0, shaker=0.9, claps=0.9, pads=1.2, end="none", level=1.0)
    drop(97, ON_D, 1.1)
    circle(97, [(TUNE_HIGH, reed, 1.08, lead()), (UNDER_HIGH, reed, 0.62, second), (SHADE, mallet, 0.9, dict(pan=0.35, long=0.3))], sparks=1.2, shaker=1.0, claps=1.0, pads=1.3, chops=0.8)
    for j, names in enumerate(("A4 C5 F5", "B4 D5 F5", "G4 B4 E5", "A4 C5 E5", "A4 B4 F5", "G#4 B4 D5", "G4 C5 E5", "A4 C5 E5")):
        for at in (0, 1.5) if j % 2 == 0 else (0.5, 1.5):
            stab(bar0(97 + j) + at, names, 0.25, 0.55, low=False)

    # The band slips away (bars 105-108): bass, kick and claps, the lead's last words; a hit, a beat of nothing, the pickup.
    crash(bar0(105), 0.6)
    for j in range(3):
        bar = 105 + j
        walk(bar, RIFF_BASS[j] if j < 2 else "F1 F2 G1 G2", (3, 7, 13) if j % 2 == 0 else (5, 11))
        kit(bar, FLOOR[0], "." * 16, "..o...o...o...o." if j < 2 else "......o.......o.", 1.0, 0.7, 0.5 if j < 2 else 0, 1.0)
    for bar, beat, text in SLIPS:
        say(bar0(bar) + beat, text, reed, 0.95, **lead())
    say(bar0(106) + 3, "E5:.5 A5:.5", mallet, 0.8)
    for at, names in ((0, "E4 G#4 D5 G5"),):
        stab(bar0(108) + at, names, 0.5, 1.2), kick(bar0(108) + at, 1.0), snare(bar0(108) + at, 0.7), thumb(bar0(108) + at, n("E2"), 0.5, 1.1)
    # (bar 108's last two beats are the pickup the file opens on.)

    # ---- the mix ----
    # The kick makes room: the held and shimmering parts most, the bass a little.
    room_ = np.zeros(x.N)
    t = np.arange(int(0.25 * sr)) / sr
    dip = np.minimum(1, t / 0.004) * np.exp(-t / 0.07)
    for b, vol in kicks:
        i0 = int(round(b * beat_s * sr)) % x.N
        k = min(len(dip), x.N - i0)
        room_[i0 : i0 + k] = np.maximum(room_[i0 : i0 + k], dip[:k] * min(1.0, vol))
        if k < len(dip):
            room_[: len(dip) - k] = np.maximum(room_[: len(dip) - k], dip[k:] * min(1.0, vol))
    for name, depth in (("pad", 0.6), ("spark", 0.4), ("keys", 0.2), ("bass", 0.28), ("climb", 0.2)):
        x.buses[name] = x.bus(name) * (1 - depth * room_)
    if only:
        x.buses = {name: bus for name, bus in x.buses.items() if name in only}

    f = np.fft.rfftfreq(x.N, 1 / sr)

    def space(name, secs, wet, shine=0.0, over=1500, low_=250, dark=4500):
        """A room on one bus, its own dice (so a voice changed leaves the others' rooms alone). `shine`: a lift above `over` Hz."""
        if name not in x.buses:
            return
        dice = np.random.default_rng(sum(map(ord, name)))
        k = int(secs * sr)
        t = np.arange(k) / sr
        ir = np.zeros((2, x.N))
        ir[:, :k] = dice.normal(0, 1, (2, k)) * np.exp(-t / (secs / 6.9)) * np.minimum(1, t / 0.008)
        ir /= np.sqrt(np.sum(ir**2, axis=1, keepdims=True))
        dry = np.fft.rfft(x.buses[name], axis=1) * (1 + shine * f**2 / (f**2 + over**2))
        x.buses[name] = np.fft.irfft(dry * (1 + wet * np.fft.rfft(ir, axis=1) / (1 + (f / dark) ** 2) * (f > low_)), n=x.N, axis=1)

    for name, a, b in (("lead", 0.13, 0.05), ("glass", 0.2, 0.09), ("spark", 0.25, 0.12), ("trill", 0.2, 0.08), ("climb", 0.14, 0.06), ("keys", 0.08, 0.0)):
        if name in x.buses:
            x.echo(name, 0.75, a, b)
    for name, *how in (("lead", 1.1, 0.14, 0.4), ("lead2", 1.1, 0.18, 0.2), ("glass", 1.4, 0.25, 0.4), ("spark", 1.6, 0.35), ("trill", 1.3, 0.3), ("climb", 1.6, 0.25), ("keys", 0.9, 0.14, 0.4),
                            ("pad", 1.8, 0.3), ("stab", 0.45, 0.22, 0.5), ("hit", 0.9, 0.3), ("snare", 0.25, 0.12), ("crash", 1.2, 0.15),
                      ("bass", 0.2, 0.0, 1.3, 350), ("kick", 0.2, 0.0, 1.2, 900)):  # (the bass and the kick: dry, lifted where a phone can play them)
        space(name, *how)
    return x.mixdown(LEVELS, lowpass=11500)


LEVELS = {"kick": 0.9, "snare": 2.15, "hats": 2.8, "crash": 2.0, "bass": 1.1, "stab": 3.8, "hit": 2.4, "lead": 1.7, "lead2": 1.5, "glass": 1.35, "keys": 1.6,
          "spark": 8.5, "trill": 2.8, "pad": 3.1, "climb": 2.7}


LEAD_LEVEL, STAB_LEVEL = {"piano": 1.9, "chip": 0.75}, {"piano": 1.1, "chip": 0.55}  # the other voices beside the first one


def main(out: str, voice: str = "reed", only: str = "") -> None:
    write_wav(out, render(only.split(",") if only else None, voice))


if __name__ == "__main__":
    main(*sys.argv[1:])
