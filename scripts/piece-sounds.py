"""
The piece sounds (Settings: Move sound, Capture sound): makes every file in packages/app/public/sounds/pieces/. Every
option is wood (Eric, Oct 12: "slightly different wooden sounds, not chips or clicks").

- The defaults are the classic knocks, ours since Dec 1, 2026 (Eric: "Do letter A over B. A is the way to go."):
  sounds/move.mp3, capture.mp3 and castle.mp3, made from nothing by scripts/make-sounds.py. This script doesn't write
  them; it measures their loudness (below).
- "Classic light", "Classic deep", "Classic soft" (and the captures' "... double"): close variations of the classic
  knocks, made here from make-sounds.py's own samples (before the mp3, so there is no second lossy pass) by a small
  pitch shift (resampling), a gentle high-shelf EQ and a slightly shorter or longer decay (VARIATIONS, below). Ours.
- The rest: Kenney's CC0 *Impact Sounds*, or made here (ours, no license needed).

Every file is trimmed to start on its hit (so it lands with the piece), faded out, and leveled to the classic knock of
its kind: the loudest 30 ms, heard through a phone speaker (high-passed at 200 Hz) and the game's own 6 kHz low-pass,
matches sounds/move.mp3 (moves) or sounds/capture.mp3 (captures). Sources and licenses: sounds/SOURCES.md.

    # for Kenney's, put the CC0 pack, unzipped, in a folder first: https://kenney.nl/assets/impact-sounds -> <dir>/
    python3 scripts/piece-sounds.py <dir> [name ...]   # needs numpy and ffmpeg; names default to all
    python3 scripts/piece-sounds.py --ours [name ...]  # only ours: the classic variations and the tap (no download)
"""
import glob, importlib.util, math, os, subprocess, sys
import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
SOUNDS = os.path.join(HERE, "../packages/app/public/sounds")
OUT = os.path.join(SOUNDS, "pieces")
ARGS = sys.argv[1:]
PACKS = None if not ARGS or ARGS[0] == "--ours" else ARGS[0]
ONLY = set(ARGS[1:])


def load(path):
    # (An mp3 is read as an mp3: left to guess, ffmpeg took one 37 ms file's few frames for H.263 video and refused it.)
    kind = ["-f", "mp3"] if path.endswith(".mp3") else []
    raw = subprocess.run(["ffmpeg", "-v", "error", *kind, "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def pack(name):
    hits = glob.glob(os.path.join(PACKS, "**", name), recursive=True)
    if not hits:
        sys.exit(f"{name} not found under {PACKS}")
    return load(hits[0])


def biquad(x, kind, f, q=0.707):
    """An RBJ biquad (the same shapes as Web Audio's BiquadFilterNode)."""
    w = 2 * math.pi * f / SR
    a = math.sin(w) / (2 * q)
    c = math.cos(w)
    if kind == "lowpass":
        b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
    elif kind == "highpass":
        b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
    else:  # bandpass, 0 dB peak
        b = [a, 0.0, -a]
    a0, a1, a2 = 1 + a, -2 * c, 1 - a
    b0, b1, b2 = (v / a0 for v in b)
    a1, a2 = a1 / a0, a2 / a0
    y = np.zeros_like(x)
    x1 = x2 = y1 = y2 = 0.0
    for i, v in enumerate(x):
        out = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, v, y1, out
        y[i] = out
    return y


def high_shelf(x, f, db):
    """An RBJ high shelf (slope 1): `db` above about `f`, flat below. Brighter (+) or darker (-)."""
    A = 10 ** (db / 40)
    w = 2 * math.pi * f / SR
    c, sn = math.cos(w), math.sin(w)
    alpha = sn / 2 * math.sqrt(2)
    r = 2 * math.sqrt(A) * alpha
    b = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)]
    a = [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]
    b0, b1, b2 = (v / a[0] for v in b)
    a1, a2 = a[1] / a[0], a[2] / a[0]
    y = np.zeros_like(x)
    x1 = x2 = y1 = y2 = 0.0
    for i, v in enumerate(x):
        out = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, v, y1, out
        y[i] = out
    return y


def hits(x, rise_db=20, quiet=0.02):
    """Where each knock peaks: the loudest 2 ms within `rise_db` of the loudest, after at least `quiet` s below it."""
    w = int(0.002 * SR)
    r = np.sqrt(np.convolve(x * x, np.ones(w) / w, mode="same"))
    loud = r > r.max() * 10 ** (-rise_db / 20)
    out, last = [], -10 ** 9
    for i in np.flatnonzero(loud):
        if i - last > quiet * SR:
            j = i + int(np.argmax(r[i:i + int(0.01 * SR)]))
            out.append(j)
        last = i
    return out


def decay(x, tau, max_db=6.0):
    """
    A shorter (tau > 0) or longer (tau < 0) decay: from each knock's peak to the next knock, the sound is multiplied by
    exp(-t / tau), where t is the time since that peak (a longer decay's gain is held at `max_db` at most).
    """
    g = np.ones(len(x))
    peaks = hits(x) + [len(x)]
    for p, q in zip(peaks, peaks[1:]):
        t = np.arange(q - p) / SR
        g[p:q] = np.minimum(np.exp(-t / tau), 10 ** (max_db / 20))
    return x * g


def loudness(x):
    """The loudest 30 ms (RMS, dB) as a phone plays it in the game: high-passed at 200 Hz, low-passed at 6 kHz."""
    y = biquad(biquad(x, "highpass", 200), "lowpass", 6000)
    w = int(0.03 * SR)
    p = np.convolve(y * y, np.ones(w) / w, mode="valid") if len(y) > w else np.array([np.mean(y * y)])
    return 10 * math.log10(max(p.max(), 1e-12))


def strike(modes, length, noise=None, attack=0.0008, seed=1):
    """
    One hit: `modes` are (frequency, level, decay seconds to 1/e); `noise` is (level, decay, filter, frequency) for the
    contact; `attack` a raised-cosine fade-in so nothing clicks.
    """
    n = int(length * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for f, level, decay in modes:
        y += level * np.sin(2 * math.pi * f * t) * np.exp(-t / decay)
    if noise:
        level, decay, kind, f = noise
        rng = np.random.default_rng(seed)
        burst = rng.uniform(-1, 1, n) * np.exp(-t / decay)
        y += level * biquad(burst, kind, f, 0.9)
    a = int(attack * SR)
    if a:
        y[:a] *= 0.5 - 0.5 * np.cos(np.linspace(0, math.pi, a))
    return y


def pitch(x, semis):
    """Resample: shift pitch (and length) by `semis` semitones."""
    r = 2 ** (semis / 12)
    return np.interp(np.arange(int(len(x) / r)) * r, np.arange(len(x)), x)


def place(parts, length):
    out = np.zeros(int(length * SR))
    for at, x, level in parts:
        i = int(at * SR)
        m = min(len(x), len(out) - i)
        out[i:i + m] += level * x[:m]
    return out


def trim(x, thr_db=-30):
    """From just before the hit (the first sample within `thr_db` of the peak) on."""
    peak = np.abs(x).max()
    i = int(np.argmax(np.abs(x) > peak * 10 ** (thr_db / 20)))
    return x[max(0, i - int(0.001 * SR)):]


def finish(x, length, fade=0.03):
    """Cut to `length` seconds with a cosine fade-out over the last `fade` seconds."""
    x = x[: int(length * SR)].copy()
    f = min(int(fade * SR), len(x))
    x[len(x) - f:] *= 0.5 + 0.5 * np.cos(np.linspace(0, math.pi, f))
    return x


# --- The classic knocks' variations (ours) ----------------------------------------------------------------------

# name: (the default it's made from, semitones, shelf dB above SHELF_HZ, decay tau seconds: + shorter, - longer). Small on purpose:
# each should sound like the classic's sibling, not a new sound. (The capture's knocks ring longer than the move's, so
# the same "a little shorter" takes a gentler tau there.)
SHELF_HZ = 2500
VARIATIONS = {
    # A smaller piece: two semitones up, a little brighter, over a little sooner.
    "move-classic-light": ("move", 2, 3, 0.05),
    "capture-classic-light": ("capture", 2, 3, 0.12),
    # A bigger piece: two semitones down, a little darker, ringing a little longer.
    "move-classic-deep": ("move", -2, -3, -0.05),
    "capture-classic-deep": ("capture", -2, -3, -0.06),
    # Softer: a semitone down, darker, and over a little sooner (as on a felted base).
    "move-classic-soft": ("move", -1, -5, 0.08),
    "capture-classic-soft": ("capture", -1, -5, 0.15),
}


_defaults = {}


def default(kind):
    """The default move or capture knock as scripts/make-sounds.py makes it (its samples, not the mp3)."""
    if kind not in _defaults:
        spec = importlib.util.spec_from_file_location("make_sounds", os.path.join(HERE, "make-sounds.py"))
        made = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(made)
        _defaults[kind] = made.make(kind)
    return _defaults[kind]


def classic_variation(name):
    src, semis, shelf, tau = VARIATIONS[name]
    return lambda: trim(decay(high_shelf(pitch(default(src), semis), SHELF_HZ, shelf), tau))


# --- Ours -------------------------------------------------------------------------------------------------------

def wood_tap():
    """A short, bright wooden knock (as the game's first knock was: about 13 ms to fall 20 dB, centered near 1.2 kHz)."""
    return strike([(1180, 1.0, 0.0075), (2650, 0.42, 0.0042), (610, 0.55, 0.011), (4100, 0.12, 0.0025)], 0.09, noise=(0.45, 0.0005, "bandpass", 2600), seed=6)


# --- Kenney's (CC0) ---------------------------------------------------------------------------------------------

def light_wood():
    return trim(pack("impactWood_light_000.ogg"))


def ringing_wood():
    return trim(pack("impactWood_light_004.ogg"))


def deep_wood():
    return trim(pack("impactWood_light_003.ogg"))


def bright_wood():
    # A smaller piece: pitched up three semitones.
    return trim(pitch(pack("impactWood_light_002.ogg"), 3))


def heavy_wood():
    return trim(pack("impactWood_medium_002.ogg"))


def double_knock():
    # Piece on piece, then the board: a light knock, then a heavy one 45 ms later (as the old capture did).
    return place([(0, light_wood(), 0.7), (0.045, trim(pack("impactWood_medium_000.ogg")), 1.0)], 0.32)


def big_wood():
    return trim(pack("impactWood_heavy_003.ogg"))


def short_wood():
    return trim(pack("impactWood_medium_003.ogg"))


def wood_block():
    # A hollow block: pitched up two semitones.
    return trim(pitch(pack("impactWood_medium_004.ogg"), 2))


# name: (make, kind it's leveled against, length seconds, fade seconds, ours). The classic variations first.
FILES = {
    "move-classic-light": (classic_variation("move-classic-light"), "move", 0.045, 0.012, True),
    "move-classic-deep": (classic_variation("move-classic-deep"), "move", 0.055, 0.015, True),
    "move-classic-soft": (classic_variation("move-classic-soft"), "move", 0.045, 0.012, True),
    "capture-classic-light": (classic_variation("capture-classic-light"), "capture", 0.24, 0.03, True),
    "capture-classic-deep": (classic_variation("capture-classic-deep"), "capture", 0.30, 0.04, True),
    "capture-classic-soft": (classic_variation("capture-classic-soft"), "capture", 0.26, 0.03, True),
    "move-light-wood": (light_wood, "move", 0.14, 0.05, False),
    "move-wood-tap": (wood_tap, "move", 0.09, 0.04, True),
    "move-ringing-wood": (ringing_wood, "move", 0.22, 0.10, False),
    "move-deep-wood": (deep_wood, "move", 0.18, 0.08, False),
    "move-bright-wood": (bright_wood, "move", 0.14, 0.05, False),
    "capture-heavy-wood": (heavy_wood, "capture", 0.26, 0.10, False),
    "capture-double-knock": (double_knock, "capture", 0.30, 0.10, False),
    "capture-big-wood": (big_wood, "capture", 0.28, 0.12, False),
    "capture-short-wood": (short_wood, "capture", 0.20, 0.08, False),
    "capture-wood-block": (wood_block, "capture", 0.24, 0.10, False),
}


def encode(x, path):
    pcm = np.clip(x, -1, 1).astype("<f4").tobytes()
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "96k", path],
        input=pcm, check=True,
    )


def main():
    os.makedirs(OUT, exist_ok=True)
    # The classic knocks' loudness (dB, as `loudness` measures it): -19.98 (move) and -20.61 (capture); the knocks
    # they replaced on Dec 1, 2026 measured -19.95 and -20.57, so Kenney's options, leveled to those, still match.
    target = {kind: loudness(load(os.path.join(SOUNDS, f"{kind}.mp3"))) for kind in ("move", "capture")}
    print(f"targets: move {target['move']:.1f} dB, capture {target['capture']:.1f} dB")
    for name, (make, kind, length, fade, ours) in FILES.items():
        if ONLY and name not in ONLY:
            continue
        if not ours and PACKS is None:
            continue
        x = finish(make(), length, fade)
        x *= 10 ** ((target[kind] - loudness(x)) / 20)
        peak = 20 * math.log10(np.abs(x).max())
        if peak > -1:
            sys.exit(f"{name}: peak {peak:.1f} dBFS after leveling (would clip)")
        path = os.path.join(OUT, f"{name}.mp3")
        encode(x, path)
        got = load(path)
        # The mp3 shifts the loudness by about half a decibel: level what's heard, once more, from the encoded file.
        miss = target[kind] - loudness(got)
        if abs(miss) > 0.05:
            x *= 10 ** (miss / 20)
            peak = 20 * math.log10(np.abs(x).max())
            if peak > -1:
                sys.exit(f"{name}: peak {peak:.1f} dBFS after leveling (would clip)")
            encode(x, path)
            got = load(path)
        print(f"{name:20s} {len(x) / SR * 1000:4.0f} ms  peak {peak:5.1f} dBFS  loudness {loudness(got):5.1f} dB  {os.path.getsize(path):5d} bytes")


main()
