"""Song AR (Eric, Dec 18): the Holiday Dungeon's walking music: a loop of 2:49. Every sample is computed (synth.py);
nothing in it is recorded.

The tune is Eric's own. He played it on a piano, sent the recordings to another assistant, and sent its write-up of
them: "CRITICAL INSTRUCTION: This track is built directly on the user's ORIGINAL composition transcribed from their
live recordings. You MUST lock in the exact melody notes, phrasing, and parallel-octave hook". And his own words:
"I just played poorly on the piano, but then it's helping ... basically I think what it already says, but ... like
how for the Chess Town song, it's more of like a repeatable sort of ... it's not like boss upbeat music, but it's a
nice sound. And we want to still incorporate some of the themes of like the Christmas, like the silver bells in a
bit ... you try to follow the pattern here and you can add your own flavor to it."

So this plan is his to give (SOUNDS.md: his own played material, and his own plan, are built as written), and it is:
  - His three phrases and his hook in octaves, note for note and in his rhythm (PHRASE_1 to PHRASE_3, HOOK below);
    the plan's chords under them (C, A minor, E minor, A minor, F, D minor, all with their sevenths and ninths, two
    bars each; D minor and E minor to turn round), its pad voicings, its bass notes, its five sections of 48 bars at
    136, A natural minor.
  - The lead is a horsehead fiddle (the plan's matouqin; morin khuur), bowed: computed here, not sampled (the plan
    allows either; Eric wants the instruments our own: Dec 3). The first one was a violin's overtones at the plan's
    octave and he threw it out ("the fiddle is shit. It was supposed to be ... MATOUQUIN"). This one (khuur_stroke)
    is built to a real one's measurements: its box's humps and how dark it is, three strands to a string, slides,
    wide vibrato, the bow turning, the hair's rasp; and by default it plays his tune an octave under the plan's
    notes, where the instrument sings (`voice`; his to pick, from clips). In the hook, two of them an octave apart.
  - The backing is Santa's song's cold (song_aq.py: the glass pad, the bass whose filter snaps shut, the breakbeat
    with its snare in a hall, sonar bells, the breakdown's clangs, wind and low pulses), turned down to walk to: a
    softer kit, no fills to speak of, no crash, no fast arpeggio (the plan: "DO NOT spam fast climbing arpeggios").
What is mine ("add your own flavor"): the 48 bars are played twice, since a walk through the dungeon is long and his
themes run about 2:45; the second time the silver bells of Santa's song (his "silver bells in a bit") have his first
phrase alone over the pad before the fiddle comes back, answer the fiddle where it rests, ring on the hook's notes
and take the plan's four-note answer; a cello holds long notes under the tune; sleigh bells are the shaker, quietly.

  0:00  the pad, a low cello, a soft beat, two sonar bells; the pulsing bass from 0:07
  0:14  his tune on the fiddle: three phrases; the bell answers with four notes (0:35)
  0:42  his hook, two fiddles an octave apart; then his first phrase the same way
  0:56  the cavern: low pulses, clangs in echo, wind, the fiddle and a cello holding A and E; a soft fill
  1:10  his third phrase and the hook again, bells over them; it turns on E minor
  1:25  the second time round: silver bells with his first phrase, alone over the pad
  1:39  the tune again, silver bells answering in its rests, a cello under it
  2:07  the hook, silver bells ringing on its notes
  2:21  the cavern
  2:35  the last phrases; E minor, and round to the top
  python3 song_ar.py <out.wav>
"""
import sys

import numpy as np

from song_aq import SECOND, second_wave
from song_r import beats, notes
from synth import SR, Mix, n, write_wav

LOOP = 48  # the plan's bars
BARS = 2 * LOOP
BEATS = 4 * BARS
SECS = 169.344  # 2:49; its length in samples (8,128,512) has only small factors, which keeps the mix's transforms quick
BPM = 60 * BEATS / SECS  # 136.05
S = 60 / BPM  # a beat's seconds

# ---- Eric's tune, as the plan has it from his recordings ----
PHRASE_1 = "E5:1 G5:1 D6:4 C6:1 D6:1 | C6:2 B5:1 A5:5"
PHRASE_2 = "E5:1 G5:1 B5:4 C6:1 B5:1 | A5:6 -:2"
PHRASE_3 = "A4:1 C5:1 G5:4 F5:1 G5:1 | F5:2 E5:1 D5:5"  # his first phrase a fifth down
HOOK = "G5:2 F5:2 | G5:2 F5:2 | E5:2 D5:6"  # with the same an octave under it
REPLY = "A5:4 | G5:4 | E5:4 | D5:4"  # the plan's four notes for the bell, after the tune
# ---- mine: the bells over the last phrases; the silver bells' answers in the tune's rests; the cello's long notes ----
OVER_3 = "-:2 E6:2 | C6:4 | A5:2 F5:2 | E5:4"
OVER_HOOK = "C6:2 A5:2 | C6:2 A5:2 | G5:2 F5:2 | B5:4"
ANSWERS = ((13, "C6:1 E6:2"), (30, "E6:1 C6:1"), (45, "F5:1 A5:2"))  # (beats into the tune, the notes)
UNDER = "G4:8 | E4:8 | G4:8 | E4:6 -:2 | C4:8 | A3:8 | F4:8 | G4:8"
for _text, _beats in ((PHRASE_1, 16), (PHRASE_2, 16), (PHRASE_3, 16), (HOOK, 16), (REPLY, 16), (OVER_3, 16), (OVER_HOOK, 16), (UNDER, 64)):
    assert beats(_text) == _beats, (_text[:24], beats(_text))

# ---- the plan's chords: the bass's root, the pad's notes ----
CH = {"C": (36, (48, 55, 59, 62)), "Am": (33, (45, 52, 59, 60)), "Em": (40, (52, 59, 62, 67)), "F": (41, (41, 48, 55, 57)), "Dm": (38, (50, 57, 64, 65))}
ONCE = ([("C", 8), ("Am", 8), ("F", 8), ("Dm", 4), ("Em", 4)]  # the opening
        + [("C", 8), ("Am", 8), ("Em", 8), ("Am", 8), ("F", 8), ("Dm", 8), ("Dm", 8), ("Em", 8)]  # the tune
        + [("F", 8), ("Dm", 8), ("C", 8), ("Am", 8)]  # the hook
        + [("-", 32)]  # the cavern
        + [("F", 8), ("Dm", 8), ("F", 8), ("Dm", 4), ("Em", 4)])  # the last phrases
assert sum(d for _, d in ONCE) == 4 * LOOP
TUNE, CLIMAX, CAVE, LAST = 32, 96, 128, 160  # beats into the 48 bars

# ---- the patterns (a 16th a step) ----
KICKS, SNARES = (0, 6, 8), (4, 12)  # the plan's: the kick on 1, the "and" of 2 and 3
BASS = (0, 0, 12, 0, 0, 7, 0, 12, 0, 0, 12, 0, 7, 0, 12, 0)  # the root, its fifth and its octave
PULSE = ((0, 0), (3, 0), (6, 0), (10, 12), (12, 7), (14, 10), (16, 0), (19, 0), (22, 0), (24, 3), (27, 5), (30, 7))  # the cavern's two bars


# ---- the horsehead fiddle (matouqin, morin khuur) ----
# Its box, as measured on a recording of one (Dec 18; SOUNDS.md): how loud it makes each frequency (Hz, dB). Strong
# from 190 to 290 Hz, a second and third hump near 700 and 1100, little above 1500 and next to nothing above 4000.
BODY_HZ = np.array([90, 141, 188, 250, 285, 340, 422, 562, 703, 844, 984, 1125, 1300, 1500, 2000, 2900, 3800, 5000, 7000, 10000.0])
BODY_DB = np.array([-26, -18, -2, 5, 6, 0, -5, -4, 1, -4, -4, 1, -6, -12, -14, -16, -20, -25, -31, -38.0])
TOY = {"toy": 1.07, "box": 1.17}  # the struck voices' levels in the fiddle's place
RASP = 0.1  # the bow's hair on the string, against the note (both at their held levels)


def khuur_body(f):
    return 10 ** (np.interp(np.log2(np.maximum(f, 60.0)), np.log2(BODY_HZ), BODY_DB) / 20)


def khuur_stroke(x, run, seed=0, drone=None):
    """A run of joined notes on the horsehead fiddle ([(beat, beats, midi)]), its held level 1 (RMS). A string of it
    is a bundle of hairs, so each note is three strands a few cents apart, each wandering a little; the note is a
    bowed string's (every overtone, the nth 1/n as loud) through the box above, so it is dark and its overtones swell
    and fade as vibrato carries them across the box's humps. The pitch slides from note to note; a long note takes a
    wide vibrato once it settles, and swells; the bow turns on long notes and every couple of seconds (the tone dips
    and scratches); the hair's rasp runs through it all, in step with the string. `drone`: an open string (midi)
    sounding under the tune on the same bow."""
    sr, tau = x.sr, 2 * np.pi
    gen = np.random.default_rng(900 + seed)
    beat = x.beat_s
    k = int(sum(d for _, d, _ in run) * beat * sr) + int(0.35 * sr)
    t = np.arange(k) / sr

    def wander(rate, size):
        """A slow random curve, about +-size, turning `rate` times a second."""
        pts = gen.normal(0, size, int(k / sr * rate) + 4)
        return np.interp(t * rate, np.arange(len(pts)), pts)

    pitch, vib, amp, scratch = np.zeros(k), np.zeros(k), np.ones(k), np.zeros(k)
    at, last, bowed = 0.0, None, 0.0
    for _, d, m in run:
        i = int(at * beat * sr)
        age, secs = t[i:] - t[i], d * beat
        turn = last is None or secs >= 0.8 or bowed + secs > 2.2
        if last is None:
            pitch[i:] = m - 0.4 * np.exp(-age / 0.05)  # into the first note from a little under
        else:
            pitch[i:] = m - (m - last) * np.exp(-age / (0.035 + 0.005 * abs(m - last)))  # a slide; a leap takes longer
        if turn:
            if last is not None:
                amp[i:] *= 1 - 0.7 * np.exp(-age / 0.035)
            scratch[i:] += np.exp(-age / 0.045)
            bowed = 0.0
        else:
            amp[i:] *= 1 - 0.25 * np.exp(-age / 0.02)  # the finger comes down
        bowed += secs
        vib[i:] = 0
        if secs >= 0.55:
            vib[i:] = (0.22 if secs >= 1.1 else 0.12) * np.clip((age - 0.2) / 0.35, 0, 1) * np.sin(tau * (5.3 + gen.uniform(-0.3, 0.3)) * age + gen.uniform(0, tau))
        if secs >= 1.1:
            j = min(k, i + int(secs * sr))
            amp[i:j] *= 0.78 + 0.22 * np.sin(np.pi * np.linspace(0, 1, j - i)) ** 0.7
        at, last = at + d, m

    def string(p):
        """The bundle on pitch curve `p` (midi), and its middle strand's turns."""
        w, turns = np.zeros(k), None
        for cents in (-5, 0, 4):
            f = x.hz(p + cents / 100 + wander(7, 0.035))
            ph = tau * np.cumsum(f) / sr
            if cents == 0:
                turns = (ph / tau) % 1
            shimmer = 1 + wander(3, 0.08)
            for h in range(1, 80):
                fh = h * f
                if fh[k // 2] > 9000:
                    break
                w += khuur_body(fh) / h * np.sin(h * ph + gen.uniform(0, tau)) * shimmer
        return w / np.sqrt(np.mean(w**2)), turns

    w, turns = string(pitch + vib)
    if drone is not None:
        w += 0.45 * string(np.full(k, float(drone)))[0]
    size = 1 << (k - 1).bit_length()
    fr = np.fft.rfftfreq(size, 1 / sr)
    hair = np.fft.irfft(np.fft.rfft(gen.normal(0, 1, size)) * khuur_body(fr) * fr / (fr + 400), n=size)[:k] * (0.6 + 0.8 * turns)
    hair /= np.sqrt(np.mean(hair**2))
    ends = np.minimum(1, t / 0.07) * np.minimum(1, (k - 1 - np.arange(k)) / (0.3 * sr))
    return (w + RASP * hair * (1 + 2.5 * scratch)) * amp * ends * (1 + wander(2.5, 0.05))


def render(voice: str = "low") -> np.ndarray:
    """The song (stereo, at the mix's own level). `voice`: who has the tune. The horsehead fiddle: "low", an octave
    under where the plan writes it, which is where the instrument sings; "written", the plan's octave; "drone", low,
    with its open A string sounding under the tune. Or, at the plan's octave, a struck voice in the fiddle's place
    wherever it plays (Eric, Dec 18: "swap that with a toy piano box instrument"): "toy", Santa's song's toy piano;
    "box", the music box."""
    x = Mix(SECS, BEATS, os=2, seed=1219)
    down = -12 if voice in ("low", "drone") else 0
    open_a = 57 if voice == "drone" else None
    struck = voice in ("toy", "box")
    put, sr = x.put, x.sr
    rng = np.random.default_rng(1219)
    tau = 2 * np.pi

    def tail(k, secs=0.01):
        return np.minimum(1, (k - 1 - np.arange(k)) / (secs * sr))

    def hiss(k, rate, hp=0.0):
        hold = max(1, int(sr / rate))
        r = rng.uniform(-1, 1, k // hold + 2)
        if hp:
            r = r[1:] - hp * r[:-1]
        return np.repeat(r, hold)[:k]

    # ---- the fiddle ----
    def fiddle(start, text, up=0, vol=0.1, pan=0.0, slow=False, low=False, seed=0, bus="fiddle"):
        """The cello's long notes (`slow`, `low`; it was the lead too until the horsehead fiddle was rebuilt: khuur
        below). Each run of joined notes is one bow stroke: the pitch slides from note to
        note (a 16th of a second or so), a long note takes its vibrato once it settles (5.5 a second), the bow leans
        in and eases off, and there is a little rosin in it. `slow`: a held note under the others, slow to speak, no
        vibrato to speak of. `low`: a cello's body, not the fiddle's."""
        runs = []
        for b, d, m in notes(start, text):
            if runs and abs(runs[-1][-1][0] + runs[-1][-1][1] - b) < 1e-6:
                runs[-1].append((b, d, m + up))
            else:
                runs.append([(b, d, m + up)])
        gen = np.random.default_rng(700 + seed)
        for run in runs:
            long = sum(d for _, d, _ in run)
            k = x.k(long) + int(0.3 * sr)
            t = np.arange(k) / sr
            pitch, vib, lean = np.full(k, float(run[0][2])), np.zeros(k), np.ones(k)
            at, last = 0.0, None
            for b, d, m in run:
                i = int(at * S * sr)
                age = t[i:] - t[i]
                if last is None:
                    pitch[i:] = m - 0.35 * np.exp(-age / 0.03)  # into the first note from a little under
                else:
                    pitch[i:] = m - (m - last) * np.exp(-age / 0.016)
                    lean[i:] = 1 - 0.22 * np.exp(-age / 0.02)  # the finger comes down: the tone dips for an instant
                secs = d * S
                if secs >= 0.6 and not slow:
                    depth = 0.16 * np.clip((age - 0.22) / 0.3, 0, 1) * (1.0 if secs >= 1.2 else 0.6)
                    vib[i:] = depth * np.sin(tau * 5.5 * age + gen.uniform(0, tau))
                elif slow:
                    vib[i:] = 0.03 * np.sin(tau * 4.3 * age + gen.uniform(0, tau))
                if secs >= 1.2:  # a long note: the bow leans in toward its middle
                    j = min(k, i + int(secs * sr))
                    lean[i:j] *= 0.8 + 0.2 * np.sin(np.pi * np.linspace(0, 1, j - i)) ** 0.8
                at, last = at + d, m
            f = x.hz(pitch + vib)
            ph = tau * np.cumsum(f) / sr
            w = np.zeros(k)
            for h, a in enumerate(x.BOWED, 1):
                fh = h * f
                if fh.max() > 0.45 * SR:
                    break
                if low:
                    body = (0.5 + 0.9 * np.exp(-0.5 * (np.log2(fh / 250) / 0.5) ** 2) + 0.5 * np.exp(-0.5 * (np.log2(fh / 620) / 0.4) ** 2)) / (1 + (fh / 2600) ** 2)
                else:
                    body = (0.5 + 0.9 * np.exp(-0.5 * (np.log2(fh / 520) / 0.45) ** 2) + 0.6 * np.exp(-0.5 * (np.log2(fh / 1350) / 0.35) ** 2)) / (1 + (fh / 3800) ** 2)
                w += a * body * np.sin(h * ph + 1.3 * h) * (1 + 0.06 * np.sin(tau * (0.7 + 0.13 * h) * t + h))
            speak = 0.4 if slow else 0.07
            amp = np.minimum(1, t / speak) * np.minimum(1, (k - 1 - np.arange(k)) / ((0.6 if slow else 0.25) * sr)) * lean
            size = int(sr / 5000)
            rosin = np.convolve(gen.uniform(-1, 1, k + size), np.ones(size) / size, "same")[:k]
            put(bus, run[0][0], (w / 2.2 + 0.05 * rosin) * amp * vol, pan)

    def khuur(start, text, up=0, vol=0.1, pan=0.0, seed=0, drone=None):
        """A line on the horsehead fiddle (khuur_stroke above), a stroke for each run of joined notes."""
        runs = []
        for b, d, m in notes(start, text):
            if runs and abs(runs[-1][-1][0] + runs[-1][-1][1] - b) < 1e-6:
                runs[-1].append((b, d, m + up + down))
            else:
                runs.append([(b, d, m + up + down)])
        for i, run in enumerate(runs):
            put("fiddle", run[0][0], khuur_stroke(x, run, seed=31 * seed + i, drone=drone) * vol, pan)

    def lead(start, text, up=0, vol=0.1, pan=0.0, seed=0, drone=None):
        """The tune's voice: the horsehead fiddle, or the struck voice in its place."""
        if not struck:
            return khuur(start, text, up, vol, pan, seed, drone)
        for b, d, m in notes(start, text):
            if voice == "toy":
                put("toy", b, second_wave(x, "toy", m + up, d, rung) * vol * SECOND["toy"][1], pan)
            else:
                put("toy", b, x.struck("box", m + up) * vol * 2.0, pan)

    # ---- the kit (a soft one) ----
    def kick(b, vol=0.4, deep=False):
        k = int((0.36 if deep else 0.24) * sr)
        t = np.arange(k) / sr
        w = np.tanh(1.6 * np.sin(tau * np.cumsum((50 if deep else 56) + 140 * np.exp(-t / 0.014)) / sr) * np.exp(-t / (0.17 if deep else 0.09)))
        put("kick", b, w * tail(k) * vol)

    def snare(b, vol=0.2):
        k = int(0.24 * sr)
        t = np.arange(k) / sr
        body = np.sin(tau * np.cumsum(185 + 60 * np.exp(-t / 0.012)) / sr) * np.exp(-t / 0.045)
        gate = np.minimum(1, np.maximum(0, (0.2 - t) / 0.03))
        put("snare", b, (0.7 * body + 0.9 * hiss(k, 8000, 0.5) * np.exp(-t / 0.12)) * gate * vol, 0.05)

    def tom(b, m, vol=0.3):
        k = int(0.32 * sr)
        t = np.arange(k) / sr
        put("toms", b, np.sin(tau * np.cumsum(x.hz(m) * (1 + 0.5 * np.exp(-t / 0.03))) / sr) * np.exp(-t / 0.11) * tail(k) * vol, 0.35 if m > 45 else -0.35)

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

    def beat(b, vol=1.0, bells=False):
        """A bar of the beat: the kick, the snare on 2 and 4, sleigh bells on every 16th (and, `bells`, on the beats)."""
        for i in KICKS:
            kick(b + i / 4, (0.4 if i == 0 else 0.32) * vol)
        for i in SNARES:
            snare(b + i / 4, 0.2 * vol)
        for i in range(16):
            jingle(b + i / 4, (0.4 if i % 4 == 0 else 0.3 if i % 2 == 0 else 0.2) * vol, 0.3 if i % 2 == 0 else -0.3)
        if bells:
            for i in range(4):
                jingle(b + i, 0.5, -0.5)

    # ---- the low end, the pad, the bells ----
    lows = {}

    def zap(m, hard):
        """The bass's note: a sawtooth whose filter snaps shut (1600 Hz to 280 in a tenth of a second)."""
        if (m, hard) not in lows:
            k = x.k(0.24)
            t = np.arange(k) / sr
            f0 = x.hz(m)
            cut = 280 + (2100 if hard else 1320) * np.exp(-t / 0.03)
            w = np.zeros(k)
            for h in range(1, int(5000 / f0) + 1):
                fh = h * f0
                w += (1 / np.sqrt(1 + (fh / cut) ** 4) + 0.9 * np.exp(-((np.log2(fh / cut)) / 0.22) ** 2)) / h * np.sin(tau * fh * t + 0.3 * h)
            lows[(m, hard)] = np.tanh(1.4 * w) * np.minimum(1, t / 0.003) * tail(k, 0.012)
        return lows[(m, hard)]

    def bass_bar(b, d, root, vol=0.26):
        for i in range(int(d * 4)):
            step = BASS[(int(b * 4) + i) % 16]
            put("bass", b + i / 4, zap(root + step, step != 0) * vol * (1.0 if step == 0 else 0.85))

    def sub(b, m, d=0.7, vol=0.36):
        k = x.k(d)
        t = np.arange(k) / sr
        ph = tau * x.hz(m) * t
        put("sub", b, np.tanh(1.5 * (np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph))) * np.exp(-t / 0.25) * np.minimum(1, t / 0.006) * tail(k, 0.03) * vol)

    GLASS = [1, 0.35, 0.12, 0.2, 0.04, 0.1, 0.02, 0.07]

    def pad(b, d, ms, vol=0.028):
        """The frozen pad: each note twice, a hair apart, one each side; slow to speak, slow to go, a slow shimmer."""
        for j, m in enumerate(ms):
            for side, cents in ((-0.7, -7), (0.7, 6)):
                put("pad", b, x.tone(m + cents / 100, d + 2.5, GLASS, vol * (1.2 if j == 0 else 1.0), attack=0.12, release=1.0, trem=0.14, trem_hz=0.31 + 0.07 * j + (0.05 if side > 0 else 0)), side)

    def chime(b, d, m, vol=0.08, pan=-0.2):
        """The ice bell: an FM bell, a thinner one an octave over it."""
        put("bell", b, x.bell(m, d + 2.0, vol, 3.5, 2.4, 0.6), pan)
        put("bell", b, x.bell(m + 12, d + 1.0, 0.3 * vol, 4.0, 1.0, 0.3), pan)

    def ping(b, m, vol=0.1, pan=0.0):
        k = int(1.2 * sr)
        t = np.arange(k) / sr
        f = x.hz(m)
        put("ping", b, np.sin(tau * f * t + 0.6 * np.exp(-t / 0.05) * np.sin(tau * 2 * f * t)) * np.exp(-t / 0.3) * np.minimum(1, t / 0.002) * tail(k) * vol, pan)

    rung = {}

    def silver(b, d, m, vol=0.09, pan=0.2):
        """Santa's song's small silver bells."""
        put("silver", b, second_wave(x, "silver", m, d, rung) * vol * SECOND["silver"][1], pan)

    def clang(b, vol=0.14, pan=0.0, m=74):
        k = int(0.5 * sr)
        t = np.arange(k) / sr
        f = x.hz(m)
        w = np.sin(tau * f * t + 3.0 * np.exp(-t / 0.08) * np.sin(tau * f * 1.414 * t)) + 0.6 * np.sin(tau * f * 2.76 * t + 2.0 * np.exp(-t / 0.05) * np.sin(tau * f * 3.9 * t))
        put("clang", b, (w * np.exp(-t / 0.09) + 0.5 * hiss(k, 9000, 0.6) * np.exp(-t / 0.006)) * tail(k) * vol, pan)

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

    # ---- the 48 bars, twice ----
    for turn in range(2):
        top = 4 * LOOP * turn
        again = turn == 1
        # The chords: the pad, a low cello on each root, the bass (from the fifth bar the first time).
        b = top
        for name, d in ONCE:
            if name != "-":
                root, ms = CH[name]
                pad(b, d, ms, 0.028)
                fiddle(b, f"C4:{d}", up=root + (12 if root < 36 else 0) - 60, vol=0.05, pan=-0.15, slow=True, low=True, seed=int(b), bus="cello")
                if again or b >= top + 16:
                    bass_bar(b, d, root if root >= 36 else root + 12, 0.26)
            b += d
        # The beat: everywhere but the cavern; sleigh bells on the beats under the hook.
        for bar in range(LOOP):
            beats_in = 4 * bar
            if not CAVE <= beats_in < LAST:
                beat(top + beats_in, 0.85 if beats_in < TUNE else 1.0, bells=CLIMAX <= beats_in < CAVE and (again or beats_in >= CLIMAX + 16))
        # The opening: two sonar bells; the second time, the silver bells have his first phrase alone.
        ping(top + 7, n("E6"), 0.09, 0.4), ping(top + 23, n("G6"), 0.09, -0.4)
        if again:
            line(top, PHRASE_1, silver, vol=0.1)
        # His tune.
        for i, text in enumerate((PHRASE_1, PHRASE_2, PHRASE_3)):
            lead(top + TUNE + 16 * i, text, seed=1 + i + 50 * turn, drone=open_a)
        line(top + TUNE + 48, REPLY, silver if again else chime)
        if again:
            line(top + TUNE + 48, REPLY, chime, up=12, vol=0.04)
            for at, text in ANSWERS:
                line(top + TUNE + at, text, silver, vol=0.075)
            fiddle(top + TUNE, UNDER, up=down, vol=0.045, pan=0.25, slow=True, low=True, seed=9, bus="cello")
        # His hook, two fiddles an octave apart; then his first phrase the same way.
        for text, at in ((HOOK, CLIMAX), (PHRASE_1, CLIMAX + 16)):
            lead(top + at, text, vol=0.075, pan=0.12, seed=4 + at + 50 * turn), lead(top + at, text, up=-12, vol=0.075, pan=-0.12, seed=5 + at + 50 * turn)
        if again:
            line(top + CLIMAX, HOOK, silver, up=12, vol=0.07)
        # The cavern: low pulses on A, clangs in echo, wind, the fiddle and a cello holding A and E, sonar bells, a soft fill.
        for bar in range(8):
            c = top + CAVE + 4 * bar
            kick(c, 0.4, deep=True), kick(c + 2, 0.32, deep=True)
            if bar % 2 == 0:
                for i, over in PULSE:
                    sub(c + i / 4, 45 + over, 0.7, 0.36 * (1.0 if over == 0 else 0.8))
            clang(c + 1.5, 0.14, -0.6), clang(c + 3, 0.14, 0.6, 69 if bar % 2 else 74)
        fiddle(top + CAVE, "A2:32", vol=0.07, pan=-0.2, slow=True, low=True, seed=6, bus="cello"), fiddle(top + CAVE, "E3:32", vol=0.06, pan=0.2, slow=True, seed=7, bus="cello")
        sweep(top + CAVE, 16, 600, 3000, 800, 0.06), sweep(top + CAVE + 16, 16, 800, 2600, 1200, 0.05)
        for at, name in ((0, "A6"), (10.5, "E6"), (16, "C7"), (26, "G6")) if not again else ((0, "E6"), (9, "A6"), (18.5, "G6"), (26, "D7")):
            ping(top + CAVE + at, n(name), 0.1, 0.5 if int(at) % 2 else -0.5)
        sweep(top + LAST - 8, 8, 700, 2600, 6000, 0.05, rise=True)
        for i, m in enumerate((50, 47, 45, 43)):
            tom(top + LAST - 1 + i / 4, m, 0.2 + 0.03 * i)
        # The last phrases: his third, and the hook in octaves, bells over them; E minor, and round.
        lead(top + LAST, PHRASE_3, seed=8 + 50 * turn, drone=open_a)
        lead(top + LAST + 16, HOOK, vol=0.075, pan=0.12, seed=10 + 50 * turn), lead(top + LAST + 16, HOOK, up=-12, vol=0.075, pan=-0.12, seed=11 + 50 * turn)
        line(top + LAST, OVER_3, chime, vol=0.06), line(top + LAST + 16, OVER_HOOK, chime, vol=0.06)
        if again:
            line(top + LAST, OVER_3, silver, vol=0.06), line(top + LAST + 16, OVER_HOOK, silver, vol=0.06)

    # ---- the mix: echoes from side to side, a hall on the fiddle, the snare and the metal ----
    def hall(name, secs, wet, gen=rng):
        bus = x.buses[name]
        k = int(secs * sr)
        t = np.arange(k) / sr
        ir = np.zeros(bus.shape)
        ir[:, :k] = gen.normal(0, 1, (2, k)) * np.exp(-t / (secs / 6.9)) * np.minimum(1, t / 0.02)
        ir /= np.sqrt(np.sum(ir**2, axis=1, keepdims=True))
        f = np.fft.rfftfreq(bus.shape[1], 1 / sr)
        x.buses[name] = bus + wet * np.fft.irfft(np.fft.rfft(bus, axis=1) * np.fft.rfft(ir, axis=1) / (1 + (f / 5000) ** 2) * (f > 200), n=bus.shape[1], axis=1)

    x.echo("bell", 0.75, 0.35, 0.18), x.echo("silver", 0.75, 0.2, 0.09)
    x.echo("ping", 1.5, 0.5, 0.3), x.echo("clang", 0.75, 0.45, 0.25)
    if struck:
        x.echo("toy", 0.75, 0.16, 0.07), hall("toy", 2.2, 0.2, np.random.default_rng(77))
        rng.normal(0, 1, (2, int(3.0 * sr)))  # the fiddle's hall's share of the dice, so every other hall is as it was
    else:
        x.echo("fiddle", 0.75, 0.16, 0.07), hall("fiddle", 3.0, 0.35)
    hall("cello", 3.0, 0.3), hall("snare", 1.6, 0.3), hall("clang", 2.6, 0.4), hall("ping", 3.5, 0.6), hall("bell", 2.2, 0.2)
    levels = {"fiddle": 1.0, "cello": 2.0, "pad": 0.8, "bass": 0.42, "sub": 0.55, "kick": 0.6, "snare": 1.1, "sleigh": 1.1, "toms": 1.2,
              "bell": 2.3, "silver": 1.5, "ping": 2.0, "clang": 1.3, "wind": 1.0, "toy": TOY[voice] if struck else 1.0}
    return x.mixdown(levels, lowpass=9500, room=0.2, room_s=2.2)


def main(out: str, voice: str = "low") -> None:
    write_wav(out, render(voice))


if __name__ == "__main__":
    main(*sys.argv[1:])
