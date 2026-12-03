"""The Stranger's voice from a real singer (Dec 3: Eric's girlfriend sang it for the game): her recorded notes, played from the
song's own note lists, in place of the sound bank's two voices (sampled.py's SOLO_VOX and CHOIR_AAH).

She sang nine notes, every third half step from C4 to C6, each as "ooh" and as "aah", about two seconds each. The recordings are
private and never in the repository: VOICE_DIR names the folder they're in (ooh_01_C4.wav ... aah_09_C6.wav).

How a note is made from them:
  - the take nearest the note (never more than a half step and a bit away), its own small tuning error measured and put right,
    then shifted to the note by playing it a little faster or slower;
  - its start kept as she sang it (softened over 10 ms so it can't click); held longer than she did, its steady middle loops,
    each pass crossfaded into the next; let go over a quarter second;
  - the song's own expression and vibrato (`swell`, `bend`) applied as the bank applied them.
The one voice (SOLO_VOX's part) is her "ooh", opening toward "aah" as each note goes on, as the bank's sample does. The choir's
women (CHOIR_AAH's part) are her "aah" six times over, each copy a few cents apart, a few milliseconds late and starting its loop
somewhere else, spread across the stereo field: one singer made a section.
"""
import functools
import glob
import os
import wave

import numpy as np

from synth import SR

SOLO_VOX, CHOIR_AAH = 85, 52
NOTES = {"C4": 60, "Eb4": 63, "Fs4": 66, "A4": 69, "C5": 72, "Eb5": 75, "Fs5": 78, "A5": 81, "C6": 84}
# Her line alone at the start (until 17.2 s, Eric: "it needs just a bit of like a tiny bit of reverb or like a doubling effect"):
# a double (cents, seconds late) and more of the hall (its length in s, how much).
OPENING, DOUBLE, OPENING_ECHO = 17.2, (7.0, 0.022), (3.0, 0.22)
LOOP = (0.45, 1.75)  # the steady middle of every take (s from its start), and each pass's crossfade
FADE = 0.18
# Each part's level against the bank's for the same notes (A-weighted energy over the song's own parts, as ours.py's LEVEL).
LEVEL = {SOLO_VOX: 0.260, CHOIR_AAH: 0.320}


def available() -> bool:
    return bool(os.environ.get("VOICE_DIR")) and bool(glob.glob(os.path.join(os.environ["VOICE_DIR"], "aah_*.wav")))


def _pitch(x, sr):
    """The take's pitch (Hz) over its steady middle, by autocorrelation in 50 ms frames (the median)."""
    out = []
    w = int(0.05 * sr)
    for i in range(int(LOOP[0] * sr), int(LOOP[1] * sr) - 2 * w, w):
        s = x[i : i + 2 * w]
        lo, hi = int(sr / 1300), int(sr / 200)
        d = np.array([np.sum((s[:w] - s[t : t + w]) ** 2) for t in range(hi)])
        c = d.copy()
        c[1:] = d[1:] * np.arange(1, hi) / np.maximum(np.cumsum(d[1:]), 1e-12)
        for t in range(lo, hi - 1):
            if c[t] < 0.2 and c[t] <= c[t + 1]:
                a, b, cc = c[t - 1], c[t], c[t + 1]
                out.append(sr / (t + 0.5 * (a - cc) / (a - 2 * b + cc + 1e-12)))
                break
    return float(np.median(out))


@functools.lru_cache(maxsize=None)
def takes(vowel: str):
    """{MIDI note: (mono samples at SR, the factor that puts it in tune)} for one vowel. "aah" was recorded spread wide in
    stereo (its channels barely alike), so it is read from one channel; "ooh" is the same on both."""
    out = {}
    for path in sorted(glob.glob(os.path.join(os.environ["VOICE_DIR"], f"{vowel}_*.wav"))):
        name = os.path.basename(path)[:-4].split("_")[2]
        w = wave.open(path)
        sr, ch = w.getframerate(), w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, ch).astype(np.float64) / 32768
        x = x[:, 0] if vowel == "aah" else x.mean(axis=1)
        if sr != SR:
            x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
        x = x - np.convolve(x, np.ones(441) / 441, "same")  # no rumble or offset (a gentle high-pass, about 100 Hz)
        x[: int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))
        m = NOTES[name]
        f0 = _pitch(x, SR)
        out[m] = (x / (np.sqrt(np.mean(x[int(LOOP[0] * SR) : int(LOOP[1] * SR)] ** 2)) + 1e-9), 440 * 2 ** ((m - 69) / 12) / f0)
    return out


def _held(x, seconds, offset=0.0):
    """The take, its steady middle looped (from `offset` into it) to last `seconds`, each pass crossfaded (equal power)."""
    a, b, f = int(LOOP[0] * SR), int(LOOP[1] * SR), int(FADE * SR)
    want = int(seconds * SR) + 1
    if want <= b:
        return x[:want]
    out = list(x[:b])
    seg = x[a:b]
    start = int(offset * (b - a - f))
    seg = np.concatenate([seg[start:], seg[:start]])
    fade_in, fade_out = np.sin(np.linspace(0, np.pi / 2, f)), np.cos(np.linspace(0, np.pi / 2, f))
    out = np.array(out)
    while len(out) < want:
        out[-f:] = out[-f:] * fade_out + seg[:f] * fade_in
        out = np.concatenate([out, seg[f:]])
    return out[:want]


def _note(vowel, m, length, loud, t0, bend, cents=0.0, late=0.0, offset=0.0, let_go=0.25):
    tk = takes(vowel)
    near = min(tk, key=lambda k: abs(k - m))
    x, fix = tk[near]
    k = int((length + let_go) * SR)
    t = np.arange(k) / SR
    rate = fix * 2 ** ((m - near) / 12 + cents / 1200) * (2 ** (np.interp(t0 + t, *zip(*sorted(bend))) / 12) if bend else 1.0)
    pos = np.cumsum(np.broadcast_to(rate, (k,))) - rate if np.ndim(rate) else np.arange(k) * rate
    src = _held(x, float(pos[-1]) / SR + 0.1, offset)
    y = np.interp(pos, np.arange(len(src)), src)
    hold = int(length * SR)
    y[hold:] *= np.exp(-(t[hold:] - length) / (let_go / 4))
    y[-int(0.005 * SR) :] *= np.linspace(1, 0, int(0.005 * SR))
    lag = int(late * SR)
    return np.concatenate([np.zeros(lag), y[: k - lag]]) * (loud / 127) ** 2


def stem(notes, program, secs, swell=None, bend=None, tail=6.0, **_):
    """As sampled.stem, for the two voices: (start s, length s, MIDI note, loudness 1-127) -> stereo, `secs + tail` long."""
    want = int(round((secs + tail) * SR))
    out = np.zeros((2, want))
    alone = np.zeros((2, want))
    rng = np.random.default_rng(program * 7 + len(notes))
    for start, length, m, loud in notes:
        i = int(round(start * SR))
        if program == SOLO_VOX:
            def sing(cents=0.0, late=0.0):
                ooh = _note("ooh", m, length, loud, start, bend, cents=cents, late=late)
                aah = _note("aah", m, length, loud, start, bend, cents=cents, late=late)
                t = np.arange(len(ooh)) / SR
                mix = 0.45 * np.clip((t - 0.15) / 0.9, 0, 1)  # "ooh", opening toward "aah" (to about half) over its first second
                return (1 - mix) * ooh + mix * aah
            one = sing()
            if start < OPENING:  # her line alone: doubled (a copy 7 cents up and 22 ms late), the two a little apart
                two = sing(DOUBLE[0], DOUBLE[1])
                y = np.vstack([one + 0.75 * two, 0.8 * one + 0.95 * two]) / np.sqrt(1 + 0.6**2) / 1.12
                y = y[:, : max(0, want - i)]
                alone[:, i : i + y.shape[1]] += y
                continue
            y = np.vstack([one] * 2)
        else:
            y = np.zeros((2, int((length + 0.35) * SR)))
            for s in range(6):
                pan = (s - 2.5) / 2.5 * 0.7
                one = _note("aah", m, length, loud, start, bend, cents=rng.uniform(-11, 11), late=rng.uniform(0, 0.035), offset=rng.uniform(0, 1), let_go=0.35)
                y[0] += one[: y.shape[1]] * (1 - max(0.0, pan)) / np.sqrt(6)
                y[1] += one[: y.shape[1]] * (1 + min(0.0, pan)) / np.sqrt(6)
        y = y[:, : max(0, want - i)]
        out[:, i : i + y.shape[1]] += y
    if program == SOLO_VOX and alone.any():  # a little more of the stone hall on her line alone
        k = int(OPENING_ECHO[0] * SR)
        ir = np.random.default_rng(17).normal(0, 1, (2, k)) * np.exp(-np.arange(k) / SR / (OPENING_ECHO[0] / 6.9)) * np.minimum(1, np.arange(k) / SR / 0.03)
        ir /= np.sqrt(np.sum(ir**2, axis=1, keepdims=True))
        span = int((OPENING + 2) * SR) + k
        n = 1 << int(np.ceil(np.log2(span + k)))
        f = np.fft.rfftfreq(n, 1 / SR)
        wet = np.fft.irfft(np.fft.rfft(alone[:, :span], n, axis=1) * np.fft.rfft(ir, n, axis=1) / (1 + (f / 4500) ** 2) * (f > 150), n, axis=1)[:, :span]
        out += alone
        out[:, :span] += OPENING_ECHO[1] * wet
    if swell:
        out *= (np.interp(np.arange(want) / SR, *zip(*sorted(swell))) / 127) ** 2
    return out * LEVEL[program]
