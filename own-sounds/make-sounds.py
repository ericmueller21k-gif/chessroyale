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


def snap(shape, decay_ms, rng):
    """The crisp part of a contact: a burst of hiss a millisecond or two long, shaped across the highs.
    shape: (frequency Hz, level dB) points; the hiss follows the line through them and is silent outside them."""
    n = int(0.012 * SR)
    spec = np.fft.rfft(rng.standard_normal(n))
    freq = np.fft.rfftfreq(n, 1 / SR)
    hz, db = zip(*shape)
    curve = np.interp(np.log(np.maximum(freq, 1)), np.log(hz), db, left=-120, right=-120)
    x = np.fft.irfft(spec * 10 ** (curve / 20), n) * np.exp(-np.arange(n) / (decay_ms / 1000 * SR))
    return x / np.abs(x).max()


def knock(modes, length_ms, contact_ms=1.0, noise=0.15, seed=1, floor_hz=160, crisp=None, rattle=None):
    """One contact: the push through each resonance. modes: (frequency Hz, decay ms, gain).
    crisp: (level dB against the knock's peak, decay ms, shape) adds the snap of the contact on top.
    rattle: (level dB against the knock's peak, hold ms) adds the texture behind it: the same wood kept faintly
    ringing by a stream of tiny random touches for `hold` ms (a piece never lands perfectly still), then let go."""
    rng = np.random.default_rng(seed)
    n = int(length_ms / 1000 * SR)
    t = np.arange(n) / SR
    ring = np.zeros(n)
    for i, (f, decay_ms, gain) in enumerate(modes):
        # Every third resonance moves the other way (as a real block's do), so they don't all add up to one thump.
        ring += (1 if i % 3 else -1) * gain * np.exp(-t / (decay_ms / 1000)) * np.sin(2 * np.pi * f * t)
    x = highpass(np.convolve(push(contact_ms, noise, rng), ring)[:n], floor_hz)
    x /= np.abs(x).max()
    if crisp is not None:
        level_db, decay_ms, shape = crisp
        hiss = snap(shape, decay_ms, rng)[:n]
        x[: len(hiss)] += hiss * 10 ** (level_db / 20)
    if rattle is not None:
        level_db, hold_ms = rattle
        hold = int(hold_ms / 1000 * SR)
        touches = rng.standard_normal(n)
        touches[hold:] *= np.exp(-np.arange(n - hold) / (0.002 * SR))
        r = highpass(np.convolve(touches, ring)[:n], floor_hz)
        x += r / np.abs(r).max() * 10 ** (level_db / 20)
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
MOVE_WOOD = [(225, 9, 0.05), (300, 11, 0.10), (400, 9, 0.08), (660, 2.4, 1.00), (780, 2.2, 1.00), (930, 1.9, 0.60),
             (1010, 1.9, 1.05), (1080, 1.8, 1.10), (1200, 1.5, 0.65)]
# Piece on piece: a bright, hard click over a short body.
CLICK = [(170, 7, 0.04), (340, 9, 0.32), (600, 5, 0.28), (820, 4, 0.34), (1000, 3, 0.40), (1470, 2.5, 0.85),
         (1850, 2.2, 1.35), (2020, 2.2, 1.35), (3000, 1.6, 1.25), (3500, 1.4, 1.00)]
# The piece landing on the board afterwards: soft and low.
LAND = [(95, 10, 0.22), (170, 9, 0.40), (335, 8, 1.00), (640, 4, 0.22), (830, 3.5, 0.20)]


# The snap of each contact (Eric, Dec 1, on the first try: ours "sound like they're muted", today's "just sound
# crisper"). The first try had nothing above 3 kHz; today's knocks carry a little all the way up to 9 kHz and more.
MOVE_SNAP = [(1800, -30), (2500, 0), (3500, -9), (5000, -25), (7500, -22), (12000, -40), (16000, -50)]
CLICK_SNAP = [(2400, -30), (3000, 0), (3900, 0), (5000, -16), (7500, -25), (12000, -42), (16000, -52)]


def move(wood=MOVE_WOOD, contact_ms=0.5, noise=0.15, rebound_db=None, lead_ms=2.5, crisp_db=None):
    total = TARGET["move"]["ms"]
    crisp = None if crisp_db is None else (crisp_db, 1.5, MOVE_SNAP)
    parts = [(lead_ms, 0, knock(wood, total, contact_ms, noise, crisp=crisp))]
    if rebound_db is not None:  # the piece settling: a much quieter second touch
        parts.append((lead_ms + 17, rebound_db, knock(scale(wood, 0.9), total, 1.6, 0.05, seed=2)))
    return place(total, *parts)


def capture(click=CLICK, land=LAND, gap_ms=153, land_db=-15, settle_db=-13, click_contact_ms=0.25, lead_ms=2.5, crisp_db=None):
    total = TARGET["capture"]["ms"]
    crisp = None if crisp_db is None else (crisp_db, 2.0, CLICK_SNAP)
    parts = [(lead_ms, 0, knock(click, 80, click_contact_ms, 0.25, crisp=crisp)),
             (lead_ms + gap_ms, land_db, knock(land, 80, 2.2, 0.08, seed=3))]
    if settle_db is not None:
        parts.append((lead_ms + gap_ms + 13, land_db + settle_db, knock(scale(land, 0.94), 60, 2.5, 0.05, seed=4)))
    return place(total, *parts)


# ---------- the third try (Eric, Dec 1: the move needs "some texture sound" behind it; the capture's second part is
# "still really muted", and its 1-2 rhythm isn't today's) ----------
# What measuring today's knocks at 1 ms steps showed, and what these add:
#   - a piece doesn't land once: it touches again about 3 ms later (the move), 6 ms later (the capture's click) and
#     three more times within 17 ms of landing (the capture's second part). Those re-touches are the rhythm.
#   - after each contact the wood keeps faintly ringing, roughly, for 20 to 45 ms: the texture.
#   - the landing is not dull: its 500 to 1,500 Hz is only about 6 dB under its low thump.
LANDING = [(95, 10, 0.15), (166, 9, 0.50), (332, 8, 1.00), (480, 5, 0.30), (633, 4.5, 0.60), (760, 4, 0.45),
           (831, 4, 0.45), (1005, 3, 0.20), (1150, 3, 0.18), (1390, 2.5, 0.15), (1560, 2.5, 0.10)]


# The landing again (Eric on the fourth listen: "that second knocking sound... a bit too muted still"). Measured from
# its loudest point: today's low thump is over in about 2 ms and what rings on for the next 10 ms is the wood around
# 650 to 850 Hz; ours did the opposite (the lows rang on, the mids died), which is a dull thud. Here the lows are
# short and the mids ring.
LANDING2 = [(63, 2.5, 0.30), (92, 2.5, 0.40), (173, 2, 0.60), (205, 2, 0.55), (330, 1.8, 1.00), (525, 5, 0.10), (570, 5, 0.10), (658, 6.5, 0.20), (753, 6.5, 0.17), (835, 6.5, 0.17), (995, 4, 0.05), (1150, 3.5, 0.04), (1450, 3, 0.05), (1566, 3, 0.05), (1800, 2.5, 0.03)]


def move3(texture_db=0, lead_ms=3.9):
    total = TARGET["move"]["ms"]
    return place(total,
                 (lead_ms, 0, knock(MOVE_WOOD, total, 0.5, 0.15, crisp=(-15, 1.5, MOVE_SNAP), rattle=(MOVE_RATTLE + texture_db, 19))),
                 (lead_ms + 3, MOVE_RETOUCH, knock(scale(MOVE_WOOD, 1.03), 30, 0.5, 0.15, seed=2, crisp=(-17, 1.5, MOVE_SNAP))))


def capture3(texture_db=0, land_db=-14, gap_ms=151.5, lead_ms=3.5, click_pitch=1.0, landing=LANDING, land_decay=0.6,
             retouch_db=-3, land_rattle=None, mids=1.0, pretouch_db=None, land_pitch=1.0):
    total = TARGET["capture"]["ms"]
    at = lead_ms + gap_ms
    land = lambda freq, seed, rattle=None: knock(scale(brighter(landing, 500, mids), freq * land_pitch, land_decay), 80, 0.6, 0.15, seed=seed, floor_hz=140,
                                                 crisp=(-22, 1.5, MOVE_SNAP), rattle=rattle)
    return place(total,
                 (lead_ms, 0, knock(scale(CLICK, click_pitch), 80, 0.25, 0.25, crisp=(-4, 2.0, CLICK_SNAP), rattle=(CLICK_RATTLE + texture_db, 40))),
                 (lead_ms + 6, -10, knock(scale(CLICK, 0.97 * click_pitch), 40, 0.3, 0.2, seed=5, crisp=(-6, 2.0, CLICK_SNAP))),
                 (at, land_db, land(1.0, 3, ((LAND_RATTLE if land_rattle is None else land_rattle) + texture_db, 42))),
                 (at + 3, land_db + retouch_db, land(1.04, 4)),
                 (at + 11, land_db - 9, land(0.97, 6)),
                 (at + 17, land_db - 13, land(1.02, 7)),
                 # today's landing brushes the board about 1.5 ms before it hits
                 *([] if pretouch_db is None else [(at - 1.5, land_db + pretouch_db, land(1.0, 8))]))


MOVE_RATTLE, MOVE_RETOUCH, CLICK_RATTLE, LAND_RATTLE = -23, -12, -28, -14
LAND_DB, RETOUCH_DB, LAND_RATTLE2 = -12, -10, -19


def brighter(modes, above_hz, by):
    return [(f, d, g * (by if f >= above_hz else 1)) for f, d, g in modes]


CANDIDATES = {
    # Moves.
    "move-first-try": lambda: move(),  # the first try: right shape, but nothing above 3 kHz ("muted")
    "move-crisp": lambda: move(crisp_db=-15),  # the second try: the snap added ("fine", but no texture behind it)
    "move-texture": lambda: move3(),  # the third try: a re-touch 3 ms later and the wood kept faintly ringing
    "move-texture-more": lambda: move3(texture_db=4),  # the same, the texture 4 dB louder
    "move-round": lambda: move(scale(brighter(MOVE_WOOD, 900, 0.9), 0.94, 1.15), contact_ms=0.7, noise=0.08),  # a touch deeper and softer
    "move-settle": lambda: move(rebound_db=-20),  # the close one, plus the piece settling
    # Captures.
    "capture-first-try": lambda: capture(),  # the first try: today's shape, but little above 4 kHz
    "capture-crisp": lambda: capture(crisp_db=-4),  # the second try: crisp click, but a muted landing
    "capture-match": lambda: capture3(),  # the third try: today's re-touches (the rhythm), a clear landing, texture
    "capture-match-more": lambda: capture3(texture_db=4, land_db=-11),  # the same, landing 3 dB louder, more texture
    # Eric on the third try: the capture is "the slightest bit too high pitch". Only the click is lowered: the landing already sits on today's notes.
    "capture-lower": lambda: capture3(click_pitch=2 ** (-1 / 12)),  # the click one semitone lower (6%)
    "capture-lower-2": lambda: capture3(click_pitch=2 ** (-2 / 12)),  # the click two semitones lower (11%)
    "capture-warm": lambda: capture(brighter(CLICK, 1400, 0.6), land_db=-13),  # less bite in the click
    "capture-tight": lambda: capture(gap_ms=120, land_db=-13),  # the landing sooner and a little louder
    "capture-quick": lambda: capture(gap_ms=55, land_db=-9, settle_db=None),  # two quick contacts, one gesture
}
# The two of each kept for Eric (picked from the numbers: see README.md).
CLEAR = dict(click_pitch=2 ** (-1 / 12), landing=LANDING2, land_decay=1.0)
CANDIDATES["capture-clear"] = lambda: capture3(land_db=LAND_DB, retouch_db=RETOUCH_DB, land_rattle=LAND_RATTLE2, pretouch_db=-8, **CLEAR)
CANDIDATES["capture-clear-more"] = lambda: capture3(land_db=LAND_DB + 2, retouch_db=RETOUCH_DB, land_rattle=LAND_RATTLE2, mids=1.4, pretouch_db=-8, **CLEAR)
# Eric on the rebuilt landing: "it's too deep": raise the first part slightly, "and then whatever you do for that, make
# the second part times 2 of that". Semitones up from capture-clear: the click by `up`, the landing by twice `up`.
# Measuring the rebuilt landing also showed its deepest notes (63 and 92 Hz) as loud as its main one, where today's are
# 11 dB under: part of "too deep". They are cut back here.
LANDING3 = [(f, d, g * (0.3 if f < 150 else 0.6 if f < 250 else 1)) for f, d, g in LANDING2]


def higher(up):
    st = lambda n: 2 ** (n / 12)
    return capture3(land_db=LAND_DB, retouch_db=RETOUCH_DB, land_rattle=LAND_RATTLE2, pretouch_db=-8, landing=LANDING3,
                    land_decay=1.0, click_pitch=st(-1 + up), land_pitch=st(2 * up))


CANDIDATES["capture-higher"] = lambda: higher(0.75)  # the click 0.75 of a semitone up, the landing 1.5
CANDIDATES["capture-higher-2"] = lambda: higher(1.5)  # the click 1.5 semitones up, the landing 3
KEEP = {"ours-move-a": "move-texture", "ours-move-b": "move-texture-more",
        "ours-capture-a": "capture-higher", "ours-capture-b": "capture-higher-2"}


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
