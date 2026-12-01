#!/usr/bin/env python3
"""Our own move and capture knocks, synthesized from nothing (a first try, Dec 1, 2026).

    python3 own-sounds/make-sounds.py            # needs numpy and ffmpeg; writes the mp3s beside this file
    python3 own-sounds/make-sounds.py --all      # also writes every candidate (cand-*.mp3) and prints all the numbers

How a knock is made: a very short push (a 1 ms bump plus a pinch of noise, the moment of contact) rings a handful of
damped resonances (the wood: each a sine that dies away, the high ones faster than the low ones). Nothing else: no
samples, no recordings. Today's sounds (PyChess, GPL-3.0) were only measured (length, loudness, attack, decay, where
their energy sits); the numbers we aim at are written below as plain constants, and none of their audio is read here
except to print the comparison table and to build compare.mp3 (which is for listening only, never shipped).
"""
import os, subprocess, sys
import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
SOUNDS = os.path.join(HERE, "..", "packages", "app", "public", "sounds")
BANDS = [(0, 200), (200, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 22050)]

# What we aim at, measured from today's files (decoded mp3): loudness as K-weighted energy over one 400 ms block
# (BS.1770's weighting; the files are far shorter than the 400 ms a LUFS meter needs), and the decoded length.
TARGET = {"move": {"lufs": -31.3, "ms": 42}, "capture": {"lufs": -29.4, "ms": 239}}


# ---------- the synth ----------

def biquad(x, b, a):
    y = np.zeros(len(x))
    x1 = x2 = y1 = y2 = 0.0
    for i, v in enumerate(x):
        o = b[0] * v + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2
        x2, x1, y2, y1 = x1, v, y1, o
        y[i] = o
    return y


def push(contact_ms, noise, rng):
    """The moment of contact: a smooth bump `contact_ms` long, plus a little noise that dies in about a millisecond."""
    n = max(2, int(contact_ms / 1000 * SR))
    bump = np.hanning(n)
    m = int(0.004 * SR)
    hiss = rng.standard_normal(m) * np.exp(-np.arange(m) / (0.0008 * SR)) * noise
    out = np.zeros(max(n, m))
    out[:n] += bump / bump.sum()
    out[:m] += hiss / n
    return out


def knock(modes, length_ms, contact_ms=1.0, noise=0.15, seed=1, floor_hz=160):
    """One contact: the push through each resonance. modes: (frequency Hz, decay ms, gain)."""
    rng = np.random.default_rng(seed)
    n = int(length_ms / 1000 * SR)
    t = np.arange(n) / SR
    ring = np.zeros(n)
    for i, (f, decay_ms, gain) in enumerate(modes):
        # Every third resonance moves the other way (as a real block's do), so they don't all add up to one thump.
        ring += (1 if i % 3 else -1) * gain * np.exp(-t / (decay_ms / 1000)) * np.sin(2 * np.pi * f * t)
    x = highpass(np.convolve(push(contact_ms, noise, rng), ring)[:n], floor_hz)
    return x / np.abs(x).max()  # peak 1, so the gains in place() are peak against peak


def highpass(x, hz):
    """A small speaker has nothing down there anyway: take out the rumble below `hz` (a plain 2-pole high-pass)."""
    w = 2 * np.pi * hz / SR
    alpha = np.sin(w) / (2 * 0.707); c = np.cos(w); a0 = 1 + alpha
    return biquad(x, [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0], [1, -2 * c / a0, (1 - alpha) / a0])


def place(total_ms, *parts):
    """Mix contacts onto one timeline. parts: (start ms, gain dB, samples)."""
    out = np.zeros(int(total_ms / 1000 * SR))
    for start_ms, gain_db, x in parts:
        i = int(start_ms / 1000 * SR)
        x = x[: len(out) - i]
        out[i : i + len(x)] += x * 10 ** (gain_db / 20)
    fade = int(0.006 * SR)  # the last 6 ms fade to nothing, so the end never clicks
    out[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
    return out


def scale(modes, freq=1.0, decay=1.0):
    return [(f * freq, d * decay, g) for f, d, g in modes]


# The wood. A piece set down on a board: most of the sound between 500 and 1200 Hz, gone in a few milliseconds, with
# a quieter, lower body that lasts a little longer.
MOVE_WOOD = [(225, 9, 0.07), (300, 11, 0.15), (400, 9, 0.11), (660, 3.2, 1.00), (780, 3.0, 1.00), (930, 2.6, 0.60),
             (1010, 2.6, 1.05), (1080, 2.4, 1.10), (1200, 2.0, 0.65)]
# Piece on piece: a bright, hard click over a short body.
CLICK = [(170, 7, 0.04), (340, 9, 0.32), (600, 5, 0.28), (820, 4, 0.34), (1000, 3, 0.40), (1470, 2.5, 0.85),
         (1850, 2.2, 1.35), (2020, 2.2, 1.35), (3000, 1.6, 0.85)]
# The piece landing on the board afterwards: soft and low.
LAND = [(95, 10, 0.22), (170, 9, 0.40), (335, 8, 1.00), (640, 4, 0.22), (830, 3.5, 0.20)]


def move(wood=MOVE_WOOD, contact_ms=0.5, noise=0.15, rebound_db=None, lead_ms=2.5):
    total = TARGET["move"]["ms"]
    parts = [(lead_ms, 0, knock(wood, total, contact_ms, noise))]
    if rebound_db is not None:  # the piece settling: a much quieter second touch
        parts.append((lead_ms + 17, rebound_db, knock(scale(wood, 0.9), total, 1.6, 0.05, seed=2)))
    return place(total, *parts)


def capture(click=CLICK, land=LAND, gap_ms=153, land_db=-15, settle_db=-13, click_contact_ms=0.25, lead_ms=2.5):
    total = TARGET["capture"]["ms"]
    parts = [(lead_ms, 0, knock(click, 80, click_contact_ms, 0.25)),
             (lead_ms + gap_ms, land_db, knock(land, 80, 2.2, 0.08, seed=3))]
    if settle_db is not None:
        parts.append((lead_ms + gap_ms + 13, land_db + settle_db, knock(scale(land, 0.94), 60, 2.5, 0.05, seed=4)))
    return place(total, *parts)


def brighter(modes, above_hz, by):
    return [(f, d, g * (by if f >= above_hz else 1)) for f, d, g in modes]


CANDIDATES = {
    # Moves.
    "move-close": lambda: move(),  # as near today's as the numbers allow
    "move-round": lambda: move(scale(brighter(MOVE_WOOD, 900, 0.9), 0.94, 1.15), contact_ms=0.7, noise=0.08),  # a touch deeper and softer
    "move-crisp": lambda: move(MOVE_WOOD + [(2100, 1.5, 0.22), (3100, 1.2, 0.14)], contact_ms=0.35, noise=0.25),  # a little more click
    "move-settle": lambda: move(rebound_db=-20),  # the close one, plus the piece settling
    # Captures.
    "capture-close": lambda: capture(),  # click, a beat, the soft landing: today's shape
    "capture-warm": lambda: capture(brighter(CLICK, 1400, 0.6), land_db=-13),  # less bite in the click
    "capture-tight": lambda: capture(gap_ms=120, land_db=-13),  # the landing sooner and a little louder
    "capture-quick": lambda: capture(gap_ms=55, land_db=-9, settle_db=None),  # two quick contacts, one gesture
}
# The two of each kept for Eric (picked from the numbers: see README.md).
KEEP = {"ours-move-a": "move-close", "ours-move-b": "move-round",
        "ours-capture-a": "capture-close", "ours-capture-b": "capture-warm"}


# ---------- measuring and leveling ----------

def k_loudness(x):
    """K-weighted energy over one 400 ms block, in LUFS (BS.1770's two filters, worked out for 44.1 kHz)."""
    x = np.concatenate([x.astype(float), np.zeros(int(0.15 * SR))])
    f0, gain, q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    k = np.tan(np.pi * f0 / SR); vh = 10 ** (gain / 20); vb = vh ** 0.4996667741545416; a0 = 1 + k / q + k * k
    y = biquad(x, [(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0],
               [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0])
    f0, q = 38.13547087602444, 0.5003270373238773
    k = np.tan(np.pi * f0 / SR); a0 = 1 + k / q + k * k
    y = biquad(y, [1, -2, 1], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0])
    return -0.691 + 10 * np.log10(np.sum(y ** 2) / (0.4 * SR))


def level(x, lufs):
    return x * 10 ** ((lufs - k_loudness(x)) / 20)


def measure(x):
    x = x.astype(float)
    peak = np.abs(x).max()
    onset = np.argmax(np.abs(x) > peak * 0.1)
    win = int(0.003 * SR)
    env = np.sqrt(np.convolve(x ** 2, np.ones(win) / win, mode="same"))
    env_db = 20 * np.log10(env / env.max() + 1e-9)
    top = env.argmax()
    def falls(db):
        below = np.where(env_db[top:] < db)[0]
        return below[0] / SR * 1000 if len(below) else float("nan")
    spec = np.abs(np.fft.rfft(x, 1 << 15)) ** 2
    freq = np.fft.rfftfreq(1 << 15, 1 / SR)
    return {
        "ms": len(x) / SR * 1000, "lufs": k_loudness(x), "peak": 20 * np.log10(peak),
        "attack": (np.abs(x).argmax() - onset) / SR * 1000, "d10": falls(-10), "d20": falls(-20), "d30": falls(-30),
        "centroid": np.sum(freq * spec) / spec.sum(),
        "bands": [100 * spec[(freq >= lo) & (freq < hi)].sum() / spec.sum() for lo, hi in BANDS],
    }


def row(name, m):
    return (f"| `{name}` | {m['ms']:.0f} | {m['lufs']:.1f} | {m['peak']:.1f} | {m['attack']:.1f} | {m['d10']:.0f} / {m['d20']:.0f} / {m['d30']:.0f} "
            f"| {m['centroid']:.0f} | " + " / ".join(f"{b:.0f}" for b in m["bands"]) + " |")


# ---------- files ----------

def decode(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(float)


def encode(x, path):
    """The same format as today's files: mono, 44.1 kHz, 96 kbit/s mp3."""
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libmp3lame",
                    "-b:a", "96k", path], input=x.astype(np.float32).tobytes(), check=True)


def main():
    everything = "--all" in sys.argv
    kind = lambda name: "capture" if "capture" in name else "move"
    print("| file | ms | LUFS (400 ms block) | peak dBFS | attack ms | falls 10 / 20 / 30 dB after (ms) | centroid Hz | energy % in "
          + ", ".join(f"{lo}-{hi}" for lo, hi in BANDS) + " Hz |")
    print("| --- | --- | --- | --- | --- | --- | --- | --- |")
    heard = {}
    for kind_name, src in (("move", "move.mp3"), ("capture", "capture.mp3")):
        out = os.path.join(HERE, f"current-{kind_name}.mp3")
        with open(os.path.join(SOUNDS, src), "rb") as f, open(out, "wb") as g:
            g.write(f.read())  # a byte-for-byte copy, for comparison only
        heard[f"current-{kind_name}"] = decode(out)
    made = {}
    for name, build in CANDIDATES.items():
        x = level(build(), TARGET[kind(name)]["lufs"])
        for _ in range(2):  # the mp3 encoder shifts the level a hair: measure what comes out and correct
            path = os.path.join(HERE, f"cand-{name}.mp3")
            encode(x, path)
            x = x * 10 ** ((TARGET[kind(name)]["lufs"] - k_loudness(decode(path))) / 20)
        made[name] = x
        if everything:
            encode(x, path)
        else:
            os.remove(path)
    for out, name in KEEP.items():
        encode(made[name], os.path.join(HERE, out + ".mp3"))
        heard[out] = decode(os.path.join(HERE, out + ".mp3"))
    for k in ("move", "capture"):
        for name in [f"current-{k}"] + [n for n in KEEP if k in n]:
            print(row(name + ".mp3", measure(heard[name])))
        if everything:
            for name in CANDIDATES:
                if kind(name) == k:
                    print(row(f"cand-{name}.mp3", measure(decode(os.path.join(HERE, f"cand-{name}.mp3")))))
    # compare.mp3: today's move, ours A, ours B, a pause, today's capture, ours A, ours B (half a second between).
    gap, pause = np.zeros(SR // 2), np.zeros(int(1.5 * SR))
    order = ["current-move", "ours-move-a", "ours-move-b", None, "current-capture", "ours-capture-a", "ours-capture-b"]
    parts = [np.zeros(SR // 4)]
    for i, name in enumerate(order):
        parts.append(pause if name is None else heard[name])
        if name is not None and i + 1 < len(order) and order[i + 1] is not None:
            parts.append(gap)
    parts.append(np.zeros(SR // 4))
    encode(np.concatenate(parts), os.path.join(HERE, "compare.mp3"))


if __name__ == "__main__":
    main()
