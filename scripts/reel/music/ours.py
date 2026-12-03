"""The sound bank's parts made in code: a drop-in for `sampled.stem`, so a song written for the bank (song_ap.py, the
Stranger's theme) plays the same notes, at the same times and levels, with every sample computed here. Eric, Dec 3:
"be honest and say that there are no AI sounds or music"; every sound in the game is to be ours.

Each General MIDI program the songs use has its own voice, built the way synth.py builds the rest:
  - the voices (the one-voice sample, the choir's "aah", the "ooh"): a buzz at the note's pitch whose harmonics are
    shaped by three formants (the resonances that make a vowel), several singers a few cents apart for a choir (as
    song_v.py's `sing`), each with its own slow waver and a slow start as a singer's;
  - the strings: a section of bowed strings, five players a few cents apart;
  - the flute: a round, clean tone; the oboe: a reedy, nasal one; the violin: a bowed string through a
    violin's body resonances; the church bell: a bell's partials, in pairs that beat, dying away.
Each speaks as fast as the bank's did (the song starts each part that much ahead of the beat), and each is leveled to
the bank's loudness for the same notes (LEVEL, measured).

  ours.stem(notes, program, secs, swell=None, bend=None, tail=6.0, bank=0, ...)   # as sampled.stem
"""
import numpy as np

import sung
from synth import SR

TAU = 2 * np.pi
# The top every part runs up to (Hz), as the bank's recordings do (Eric, Dec 3, of a first round cut near 5 kHz: "muffled").
TOP = 16000.0
CHOIR_AAH, VOICE_OOH, SOLO_VOX = 52, 53, 85
STRINGS, VIOLIN, FLUTE, OBOE, CHURCH_BELL = 48, 40, 73, 68, 14


def hz(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


def _curve(points, t, default):
    if not points:
        return np.full(len(t), default, dtype=float)
    p = sorted(points)
    return np.interp(t, [a for a, _ in p], [b for _, b in p])


def _peak(fh, f, width):
    """A formant's resonance at `f` Hz, as heard at harmonic `fh` (1 at its center)."""
    return 1.0 / np.sqrt(1 + width * (fh / f - f / fh) ** 2)


# Each program's sound: its harmonics' shape (a function of the harmonic's Hz and number), how many players, how far apart
# (cents), its waver (depth, Hz), its start (s, to full), its let go (s), breath, and its own vibrato once a note settles.
def _vowel(f1, f2, f3, tilt=1.2):
    return lambda fh, h: (_peak(fh, f1, 25) + 0.6 * _peak(fh, f2, 35) + 0.2 * _peak(fh, f3, 50) + 0.03) / h**tilt


VOICES = {
    # The one-voice sample: one woman's "ooh" opening to "ah", soft and close.
    SOLO_VOX: dict(shape=_vowel(600, 1000, 2700, 1.4), players=1, cents=0, waver=(0.004, 5.2), start=0.08, let_go=0.25, breath=0.0, vib=0.0),
    # The choir's women: "aah", six of them.
    CHOIR_AAH: dict(shape=lambda fh, h: _vowel(800, 1200, 2800, 1.25)(fh, h) / (1 + (fh / 5000) ** 4), air=(400, 6000), players=6, cents=12, waver=(0.004, 4.8), start=0.18, let_go=0.35, breath=0.0, vib=0.0),
    # "Ooh": a round, closed vowel, six singers.
    VOICE_OOH: dict(shape=_vowel(380, 850, 2600, 1.5), players=6, cents=10, waver=(0.003, 4.6), start=0.2, let_go=0.35, breath=0.0, vib=0.0),
    # A string section: a bowed string's harmonics (falling slowly) through a body's broad resonances, five players.
    STRINGS: dict(shape=lambda fh, h: (1 + 0.5 * _peak(fh, 450, 3) + 0.5 * _peak(fh, 2500, 2)) / h**0.85 / (1 + (fh / 3600) ** 4),
                  players=5, cents=9, waver=(0.003, 5.0), start=0.1, let_go=0.3, breath=0.0, vib=0.0),
    # A flute: mostly its first harmonic, a little second and third. No breath (Eric, Dec 3: "All I want to hear is a clean flute"):
    # no part here has any breath, air or noise layer now; `breath` stays for a part that might want one.
    FLUTE: dict(shape=lambda fh, h: [1.0, 0.38, 0.09, 0.03, 0.01][h - 1] if h <= 5 else 0.0, air=(800, 14000), air_tilt=2500,
                players=1, cents=0, waver=(0.0, 5.0), start=0.06, let_go=0.08, breath=0.0, vib=0.006),
    # An oboe: odd and even harmonics, a nasal peak near 1.2 kHz and another near 2.8.
    OBOE: dict(shape=lambda fh, h: (0.25 + _peak(fh, 1150, 6) + 0.1 * _peak(fh, 2800, 8)) / h**0.8 / (1 + (fh / 3000) ** 4), air=(300, 4000),
               players=1, cents=0, waver=(0.0, 5.0), start=0.16, let_go=0.08, breath=0.0, vib=0.005),
    # A violin: a bright bowed string through its body's resonances (about 280, 450 Hz, 3 kHz).
    VIOLIN: dict(shape=lambda fh, h: (0.4 + _peak(fh, 290, 6) + 0.8 * _peak(fh, 460, 6) + 2.0 * _peak(fh, 3000, 3)) / h**0.7 / (1 + (fh / 7000) ** 2),
                 players=1, cents=0, waver=(0.0, 5.0), start=0.04, let_go=0.12, breath=0.0, vib=0.0),
}

# Each program's level, set so that every part of song_ap.py sums to the bank's loudness for it (the flute, oboe and violin then
# 3 dB down: TRIM) (A-weighted energy, every
# part played both ways, Dec 3; the "ooh" as the "aah": the theme doesn't use it): the song's own levels stay as they were.
LEVEL = {SOLO_VOX: 0.593, CHOIR_AAH: 0.590, VOICE_OOH: 0.590, STRINGS: 0.194, FLUTE: 0.338, OBOE: 0.384, VIOLIN: 0.070, CHURCH_BELL: 0.516}


# Trims (program, from s, to s, dB) for song_ap.py, measured in the finished mix against the game's file (Dec 3): in the quiet bridge
# (2:11 to 2:30) every made part sat about 2.5 to 3 dB over the bank's, though each matched it alone. The flute, oboe and violin play
# only there (LEVEL has them 3 dB down); the strings play all through, so only their bridge notes are trimmed here.
TRIM = [(STRINGS, 130.0, 160.0, -2.5)]


def _note(m, length, loud, program, t0, bend, rng):
    """One note: its samples (mono) from t0, held `length` s and let go."""
    v = VOICES[program]
    k = int((length + v["let_go"]) * SR)
    t = np.arange(k) / SR
    f0 = hz(m)
    pitch = 2 ** (_curve(bend, t0 + t, 0.0) / 12) if bend else 1.0
    if v["vib"]:
        pitch = pitch * (1 + v["vib"] * np.sin(TAU * 5.4 * t) * np.clip((t - 0.25) / 0.3, 0, 1))
    top = TOP
    gains = [(h, v["shape"](h * f0, h)) for h in range(1, int(top / f0) + 1)]
    out = np.zeros(k)
    depth, rate = v["waver"]
    for p in range(v["players"]):
        cents = rng.uniform(-v["cents"], v["cents"]) if v["players"] > 1 else 0.0
        waver = 1 + depth * np.sin(TAU * (rate + 0.4 * rng.uniform(-1, 1)) * t + rng.uniform(0, TAU))
        ph = TAU * np.cumsum(f0 * 2 ** (cents / 1200) * waver * pitch) / SR
        late = int(rng.uniform(0, 0.03) * SR) if v["players"] > 1 else 0
        w = np.zeros(k)
        for h, g in gains:
            if g:
                w += g * np.sin(h * ph + rng.uniform(0, TAU))
        out[late:] += w[: k - late]
    out /= np.sqrt(v["players"])
    if v["breath"]:
        air = rng.normal(0, 1, k)
        spec = np.fft.rfft(air)
        f = np.fft.rfftfreq(k, 1 / SR)
        lo, hi = v.get("air", (150, top))
        shape = np.array([v["shape"](max(x, 40.0), 1) for x in f]) * (f > lo) * (f < hi) / (1 + (f / v.get("air_tilt", 1e9)) ** 2)
        out += v["breath"] * np.fft.irfft(spec * shape, n=k) * np.sqrt(len(gains))
    hold = int(length * SR)
    env = np.minimum(1, t / v["start"]) ** 1.5
    env[hold:] *= np.exp(-(t[hold:] - length) / (v["let_go"] / 4))
    vel = (loud / 127) ** 2
    return out * env * vel


def _bell(m, length, loud, secs_k):
    """A church bell: its partials where a bell's are (a little out of tune with the harmonics, the strongest the octave,
    the lower ones in pairs a few hertz apart, so they beat), each dying away, the high ones first. The ratios and levels
    are a measured bell's (the bank's own, for this note); the sound is made here."""
    k = secs_k
    t = np.arange(k) / SR
    f = hz(m)
    out = np.zeros(k)
    for ratio, db, decay in ((0.61, -19, 1.8), (1.0, -12, 1.6), (1.46, -6, 1.4), (2.01, 0, 1.3), (2.62, -7, 1.1), (2.92, -17, 0.9),
                             (3.19, -17, 0.9), (4.02, -12, 0.8), (5.24, -17, 0.6)):
        for split, share in ((1.0, 1.0), (0.987, 0.6)) if ratio < 4.5 else ((1.0, 1.0),):
            out += share * 10 ** (db / 20) * np.sin(TAU * ratio * split * f * t) * np.exp(-t / decay)
    out *= np.minimum(1, t / 0.003)
    return out * (loud / 127) ** 2


def stem(notes, program, secs, swell=None, bend=None, tail=6.0, bank=0, bend_range=2.0, tune=False) -> np.ndarray:
    """As sampled.stem: (start s, length s, MIDI note, loudness 1-127) -> stereo, `secs + tail` long; `swell` the
    expression over time [(s, 0-127)], `bend` the pitch [(s, half steps)]. (`bank`, `bend_range`, `tune`: the bank's
    own; the made voices are in tune already.)"""
    if program in (sung.SOLO_VOX, sung.CHOIR_AAH) and sung.available():  # her recorded voice (sung.py), when VOICE_DIR has it
        return sung.stem(notes, program, secs, swell=swell, bend=bend, tail=tail)
    want = int(round((secs + tail) * SR))
    out = np.zeros(want)
    rng = np.random.default_rng(program * 101 + len(notes))
    for start, length, m, loud in notes:
        i = int(round(start * SR))
        loud *= 10 ** (sum(db for p, t0, t1, db in TRIM if p == program and t0 <= start < t1) / 40)  # (loudness is squared)
        if program == CHURCH_BELL:
            x = _bell(m, length, loud, int(12 * SR))
        else:
            x = _note(m, length, loud, program, start, bend, rng)
        x = x[: max(0, want - i)]
        out[i : i + len(x)] += x
    if swell:
        out *= (_curve(swell, np.arange(want) / SR, 127) / 127) ** 2
    out *= LEVEL.get(program, 1.0)
    return np.vstack([out, out])
