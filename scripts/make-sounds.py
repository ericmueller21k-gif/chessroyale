#!/usr/bin/env python3
"""
The default piece sounds, ours, made here from nothing: packages/app/public/sounds/move.mp3 ("Classic knock"),
capture.mp3 ("Classic double knock"), castle.mp3 (castling) and, since Dec 30, check.mp3 (a check). Eric, on the first three, Dec 1, 2026, after six rounds of listening:
"Yep, you got it now. Do letter A over B. A is the way to go." (docs/decisions/2026-12-01-own-sounds.md).

    python3 scripts/make-sounds.py            # needs numpy and ffmpeg; writes the four mp3s and prints their numbers

How a knock is made: a very short push (a bump under a millisecond long plus a pinch of noise: the moment of contact)
rings a handful of damped resonances (the wood: each a sine that dies away), with a burst of hiss on top (the snap that
makes it crisp) and the same wood kept faintly ringing by a stream of tiny random touches (the texture behind it).
No samples and no recordings. The sounds these replaced (PyChess's, GPL-3.0) were only measured: length, loudness,
attack, decay, where their energy sits and when each contact lands. Those numbers are the plain constants below; none
of that audio is read, copied, resampled, filtered or layered here.

scripts/piece-sounds.py makes the picker's other options, the three variations of each default among them, from what
this file makes (it imports `move()` and `capture()`).
"""
import os, subprocess
import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
SOUNDS = os.path.join(HERE, "..", "packages", "app", "public", "sounds")
BANDS = [(0, 200), (200, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 22050)]

# What each sound is leveled and cut to, measured from the files these replaced (decoded mp3): loudness as K-weighted
# energy over one 400 ms block (BS.1770's weighting: the sounds are too short for a LUFS meter's own 400 ms), and the
# decoded length.
TARGET = {"move": {"lufs": -31.3, "ms": 42}, "capture": {"lufs": -29.4, "ms": 239}, "castle": {"lufs": -29.2, "ms": 364},
          # (Check, Dec 30: new, so as loud as the take Eric picked.)
          "check": {"lufs": -27.6, "ms": 190}}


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


def highpass(x, hz):
    """A small speaker has nothing down there anyway: take out the rumble below `hz` (a plain 2-pole high-pass)."""
    w = 2 * np.pi * hz / SR
    alpha = np.sin(w) / (2 * 0.707); c = np.cos(w); a0 = 1 + alpha
    return biquad(x, [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0], [1, -2 * c / a0, (1 - alpha) / a0])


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


def semitones(n):
    return 2 ** (n / 12)


# ---------- the wood ----------

# A piece set down on a board: most of the sound between 500 and 1,200 Hz, gone in about 2 ms, with a quieter, lower
# body that lasts a little longer.
MOVE_WOOD = [(225, 9, 0.05), (300, 11, 0.10), (400, 9, 0.08), (660, 2.4, 1.00), (780, 2.2, 1.00), (930, 1.9, 0.60),
             (1010, 1.9, 1.05), (1080, 1.8, 1.10), (1200, 1.5, 0.65)]
# Piece on piece: a bright, hard click over a short body.
CLICK = [(170, 7, 0.04), (340, 9, 0.32), (600, 5, 0.28), (820, 4, 0.34), (1000, 3, 0.40), (1470, 2.5, 0.85),
         (1850, 2.2, 1.35), (2020, 2.2, 1.35), (3000, 1.6, 1.25), (3500, 1.4, 1.00)]
# The captured piece's square taking the new piece: a low thump that is over in about 2 ms, and the wood around 650
# to 850 Hz ringing on after it (the other way round is a dull thud: Eric, "a bit too muted still"). Its deepest notes
# are kept well under its main one (Eric: "it's too deep").
LANDING = [(63, 2.5, 0.30), (92, 2.5, 0.40), (173, 2, 0.60), (205, 2, 0.55), (330, 1.8, 1.00), (525, 5, 0.10), (570, 5, 0.10), (658, 6.5, 0.20), (753, 6.5, 0.17), (835, 6.5, 0.17), (995, 4, 0.05), (1150, 3.5, 0.04), (1450, 3, 0.05), (1566, 3, 0.05), (1800, 2.5, 0.03)]
LANDING = [(f, d, g * (0.3 if f < 150 else 0.6 if f < 250 else 1)) for f, d, g in LANDING]

# The snap of each contact (Eric on the first try: ours "sound like they're muted", the old ones "just sound crisper":
# the first try had nothing above 3 kHz).
MOVE_SNAP = [(1800, -30), (2500, 0), (3500, -9), (5000, -25), (7500, -22), (12000, -40), (16000, -50)]
CLICK_SNAP = [(2400, -30), (3000, 0), (3900, 0), (5000, -16), (7500, -25), (12000, -42), (16000, -52)]


# ---------- the four sounds ----------

def move_knock():
    """The move, before leveling. A piece doesn't land once: it touches again 3 ms later, and the wood keeps faintly
    ringing for about 20 ms (Eric: "some texture sound" behind it "that just makes it sound like a more authentic move")."""
    total, lead = TARGET["move"]["ms"], 3.9
    return place(total,
                 (lead, 0, knock(MOVE_WOOD, total, 0.5, 0.15, crisp=(-15, 1.5, MOVE_SNAP), rattle=(-23, 19))),
                 (lead + 3, -12, knock(scale(MOVE_WOOD, 1.03), 30, 0.5, 0.15, seed=2, crisp=(-17, 1.5, MOVE_SNAP))))


def capture_knock():
    """The capture, before leveling: six contacts, at the times the old capture's landed (Eric: "I wanted to match the
    exact rhythm"). The click and its re-touch 6 ms later; 151.5 ms after the click, the landing, with a light brush
    1.5 ms before it and three more touches 3, 11 and 17 ms after. The click sits a quarter of a semitone under the
    first match and the landing a semitone and a half over it (Eric's last two rounds)."""
    total, lead = TARGET["capture"]["ms"], 3.5
    at, land_db = lead + 151.5, -12
    click = scale(CLICK, semitones(-0.25))
    land = lambda freq, seed, rattle=None: knock(scale(LANDING, freq * semitones(1.5)), 80, 0.6, 0.15, seed=seed,
                                                 floor_hz=140, crisp=(-22, 1.5, MOVE_SNAP), rattle=rattle)
    return place(total,
                 (lead, 0, knock(click, 80, 0.25, 0.25, crisp=(-4, 2.0, CLICK_SNAP), rattle=(-28, 40))),
                 (lead + 6, -10, knock(scale(click, 0.97), 40, 0.3, 0.2, seed=5, crisp=(-6, 2.0, CLICK_SNAP))),
                 (at, land_db, land(1.0, 3, (-19, 42))),
                 (at + 3, land_db - 10, land(1.04, 4)),
                 (at + 11, land_db - 9, land(0.97, 6)),
                 (at + 17, land_db - 13, land(1.02, 7)),
                 (at - 1.5, land_db - 8, land(1.0, 8)))


def castle_piece(seed):
    """One of castling's two knocks: the move's knock with a harder contact, a louder snap and more of the wood from
    1.5 to 2.4 kHz (Eric on the move knock twice: "sounds like a muffled knock. It needs to sound more like a real knock")."""
    wood = MOVE_WOOD + [(1500, 1.6, 0.55), (1900, 1.4, 0.45), (2400, 1.2, 0.30)]
    total, lead = 42, 3.9
    return place(total,
                 (lead, 0, knock(wood, total, 0.35, 0.2, seed=seed, crisp=(-10, 1.5, MOVE_SNAP), rattle=(-23, 19))),
                 (lead + 3, -12, knock(scale(wood, 1.03), 30, 0.4, 0.15, seed=seed + 1, crisp=(-14, 1.5, MOVE_SNAP))))


def castle_knock():
    """Castling, before leveling (Eric's pick of three, Dec 1: "B is good"): two bright knocks (the king, then the rook),
    298 ms apart, the first 2.7 dB under the second: the old castling sound's timing and balance."""
    return place(TARGET["castle"]["ms"], (1, -2.7, castle_piece(1)), (299, 0, castle_piece(5)))


# ---------- measuring and leveling ----------

def check_piece(freq, seed):
    """One of check's two knocks: castling's, harder and brighter still (the capture click's snap), `freq` times the move knock's pitch."""
    wood = scale(MOVE_WOOD + [(1500, 1.6, 0.7), (1900, 1.4, 0.7), (2400, 1.2, 0.5), (3100, 1.0, 0.35)], freq, 0.85)
    return place(40,
                 (1, 0, knock(wood, 38, 0.28, 0.2, seed=seed, floor_hz=260, crisp=(-7, 1.4, CLICK_SNAP))),
                 (3.5, -13, knock(scale(wood, 1.03), 28, 0.3, 0.15, seed=seed + 1, floor_hz=260, crisp=(-12, 1.4, CLICK_SNAP))))


CHECK_GAP_MS = 125


def check_knock(gap_ms=CHECK_GAP_MS):
    """Check, before leveling (Eric's pick of three, Dec 30: C, with "a slight more delay between the double tap"): two short, bright knocks,
    the second higher. Closer together than the capture's (151.5 ms), and both of them ticks, with no landing."""
    return place(gap_ms + 65, (0, -1.5, check_piece(1.12, 11)), (gap_ms, 0, check_piece(1.42, 15)))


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


def decode(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(float)


def encode(x, path):
    """Mono, 44.1 kHz, 96 kbit/s mp3."""
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libmp3lame",
                    "-b:a", "96k", path], input=x.astype(np.float32).tobytes(), check=True)


def leveled(kind, x, path):
    """`x` at its kind's loudness as it comes back out of the mp3 (the encoder shifts the level a hair: measure what
    comes out and correct, twice). Leaves the finished mp3 at `path`."""
    lufs = TARGET[kind]["lufs"]
    x = x * 10 ** ((lufs - k_loudness(x)) / 20)
    for _ in range(2):
        encode(x, path)
        x = x * 10 ** ((lufs - k_loudness(decode(path))) / 20)
    encode(x, path)
    return x


BUILD = {"move": move_knock, "capture": capture_knock, "castle": castle_knock, "check": check_knock}


def make(kind, path=None):
    """One finished sound as samples (what scripts/piece-sounds.py builds the variations from), written to `path`
    (default: a scratch file, removed)."""
    scratch = path is None
    path = path or os.path.join(HERE, f".make-sounds-{kind}.mp3")
    x = leveled(kind, BUILD[kind](), path)
    if scratch:
        os.remove(path)
    return x


def move():
    return make("move")


def capture():
    return make("capture")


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


def main():
    print("| file | ms | LUFS (400 ms block) | peak dBFS | attack ms | falls 10 / 20 / 30 dB after (ms) | centroid Hz | energy % in "
          + ", ".join(f"{lo}-{hi}" for lo, hi in BANDS) + " Hz |")
    print("| --- | --- | --- | --- | --- | --- | --- | --- |")
    for kind in BUILD:
        path = os.path.join(SOUNDS, f"{kind}.mp3")
        make(kind, path)
        m = measure(decode(path))
        print(f"| `{kind}.mp3` | {m['ms']:.0f} | {m['lufs']:.1f} | {m['peak']:.1f} | {m['attack']:.1f} | {m['d10']:.0f} / {m['d20']:.0f} / {m['d30']:.0f} "
              f"| {m['centroid']:.0f} | " + " / ".join(f"{b:.0f}" for b in m["bands"]) + f" | {os.path.getsize(path)} bytes")


if __name__ == "__main__":
    main()
