"""Checks a song's MIDI (all_midi.py's) against the song's own audio: the MIDI played through a General MIDI bank
(FluidSynth), both cut into tenths of a second, and in each the notes heard compared (12 pitch classes, the energy
in each) and where the sounds start (the rise in level). A wrong note, a missing part or a beat out of place shows.

    python3 sheets/check_midi.py <song .wav, as the song renders it, or a game .mp3> <song .mid> [skip seconds] [bank.sf2]

(A game loop file starts with `pad` seconds, 0.5, of its end: skip 0.5.)

Prints how alike the notes heard are (cosine, 0 to 1, over the tenths with sound), the same against the MIDI shifted
by half a bar or more (what unrelated music gives), and the lag (seconds) at which the starts line up best.
"""
import subprocess
import sys
import tempfile
import wave

import numpy as np

SR = 22050
HOP = 2205  # a tenth of a second


def load(path: str) -> np.ndarray:
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-ac", "1", "-ar", str(SR), f"{tmp}/x.wav"], check=True)
        with wave.open(f"{tmp}/x.wav") as w:
            return np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(float) / 32768


def play(mid: str, bank: str) -> np.ndarray:
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.6", "-r", str(SR), "-F", f"{tmp}/m.wav", bank, mid], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return load(f"{tmp}/m.wav")


def frames(x: np.ndarray):
    n = len(x) // HOP - 1
    win = np.hanning(2 * HOP)
    spec = np.abs(np.array([np.fft.rfft(x[i * HOP : i * HOP + 2 * HOP] * win) for i in range(n)])) ** 2
    f = np.fft.rfftfreq(2 * HOP, 1 / SR)
    keep = (f > 60) & (f < 2000)
    pc = np.round(12 * np.log2(f[keep] / 440)).astype(int) % 12
    chroma = np.zeros((n, 12))
    for c in range(12):
        chroma[:, c] = spec[:, keep][:, pc == c].sum(axis=1)
    level = np.log10(spec.sum(axis=1) + 1e-9)
    return chroma, level


def main(wav: str, mid: str, skip: str = "0", bank: str = "/usr/share/sounds/sf2/FluidR3_GM.sf2") -> None:
    a, b = load(wav)[int(float(skip) * SR) :], play(mid, bank)
    n = min(len(a), len(b))
    ca, la = frames(a[:n])
    cb, lb = frames(b[:n])
    on = (la > la.max() - 4) & (lb > lb.max() - 4)
    norm = lambda c: c / (np.linalg.norm(c, axis=1, keepdims=True) + 1e-12)
    sim = float((norm(ca) * norm(cb)).sum(axis=1)[on].mean())
    rng = np.random.default_rng(1)
    shifted = float(np.mean([(norm(ca) * norm(np.roll(cb, s, axis=0))).sum(axis=1)[on].mean() for s in rng.integers(20, len(cb) - 20, 8)]))
    da, db = np.diff(la).clip(0), np.diff(lb).clip(0)
    lags = range(-10, 11)
    best = max(lags, key=lambda k: float(np.dot(da[max(0, k) : len(da) + min(0, k)], db[max(0, -k) : len(db) + min(0, -k)])))
    print(f"{mid}: notes alike {sim:.2f} (shifted: {shifted:.2f}), starts line up at {best * HOP / SR:+.1f} s, {n / SR:.1f} s compared")


if __name__ == "__main__":
    main(*sys.argv[1:])
