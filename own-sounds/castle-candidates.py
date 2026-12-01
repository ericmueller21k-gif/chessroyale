#!/usr/bin/env python3
"""Three castling candidates (Dec 1, 2026), for Eric to pick from, beside the old castling sound.

Eric on the first new castling sound (the new move knock twice): "This one sounds like a muffled knock. It needs to
sound more like a real knock, like the second one, or like the one we used to use."

    python3 castle-candidates.py <path to scripts/make-sounds.py on claude/own-sounds> <old castle.mp3> <out dir>

Made from nothing with make-sounds.py's synth. The old castling sound (PyChess's) was only measured: two hits 298 ms
apart, the first 2.7 dB under the second; each a deep thump (strongest at 218 and 278 Hz, with 123 and 414 Hz, almost
nothing above 1.2 kHz) that keeps rattling about 10 dB under its peak for 28 ms. None of its audio is in ours; it is
read here only to put it first in castle-compare.mp3 (for listening, never shipped).

castle-compare.mp3 plays, as the game plays them (through sound.ts's 6 kHz low-pass): the old castle, a 1.5 s pause,
then A, B, C, a second apart.
"""
import importlib.util, os, subprocess, sys
import numpy as np

MAKE, OLD, OUT = sys.argv[1:4]
spec = importlib.util.spec_from_file_location("make_sounds", MAKE)
ms = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ms)
SR, knock, place, scale = ms.SR, ms.knock, ms.place, ms.scale
TOTAL, GAP, FIRST_DB = 364, 298, -2.7

# A king set down: a deep, heavy body (the old castle's notes), short enough to thump, not boom, with the wood above
# it ringing a little and a hard, bright contact on top, so it reads as a knock, not a thud.
DEEP = [(123, 5, 0.45), (218, 6, 0.90), (278, 6, 1.00), (414, 5, 0.50), (515, 4, 0.30), (650, 4, 0.28), (775, 3.5, 0.26),
        (1040, 3, 0.34), (1210, 2.5, 0.22), (1500, 2.2, 0.30), (1900, 2.0, 0.26), (2400, 1.6, 0.18)]


def deep_knock(crisp_db=-12, rattle_db=-14, bright=1.0, seed=11):
    """One heavy knock, 60 ms: the contact, its re-touches 8, 18 and 22 ms later (the old one's rattle), the snap."""
    wood = [(f, d, g * (bright if f >= 900 else 1)) for f, d, g in DEEP]
    hit = lambda freq, s, **kw: knock(scale(wood, freq), 60, 0.45, 0.2, seed=s, floor_hz=90, **kw)
    return place(60,
                 (2.5, 0, hit(1.0, seed, crisp=(crisp_db, 1.5, ms.MOVE_SNAP), rattle=(rattle_db, 24))),
                 (10.5, -9, hit(1.03, seed + 1, crisp=(crisp_db - 4, 1.5, ms.MOVE_SNAP))),
                 (20.5, -11, hit(0.98, seed + 2)),
                 (24.5, -12, hit(1.02, seed + 3)))


def bright_move(seed=1):
    """The picked move knock with more attack and more of its 1 to 2.5 kHz: brighter, harder."""
    wood = ms.MOVE_WOOD + [(1500, 1.6, 0.55), (1900, 1.4, 0.45), (2400, 1.2, 0.30)]
    total, lead = 42, 3.9
    return place(total,
                 (lead, 0, knock(wood, total, 0.35, 0.2, seed=seed, crisp=(-10, 1.5, ms.MOVE_SNAP), rattle=(-23, 19))),
                 (lead + 3, -12, knock(scale(wood, 1.03), 30, 0.4, 0.15, seed=seed + 1, crisp=(-14, 1.5, ms.MOVE_SNAP))))


def two(first, second):
    return place(TOTAL, (1, FIRST_DB, first), (1 + GAP, 0, second))


CANDIDATES = {
    # A: the old castle's weight and rattle, with a crisp attack: two heavy knocks.
    "castle-a": lambda: two(deep_knock(), deep_knock(seed=21)),
    # B: two of the move knock, brighter and with more attack.
    "castle-b": lambda: two(bright_move(), bright_move(seed=5)),
    # C: a heavy knock (the king), then the lighter, brighter one (the rook).
    "castle-c": lambda: two(deep_knock(bright=1.3), bright_move(seed=5)),
}


def lowpass_game(x):
    """sound.ts's output filter: Web Audio's low-pass at 6 kHz with its default Q (1 dB)."""
    w = 2 * np.pi * 6000 / SR
    q = 10 ** (1 / 20)
    alpha = np.sin(w) / (2 * q); c = np.cos(w); a0 = 1 + alpha
    return ms.biquad(x, [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0], [1, -2 * c / a0, (1 - alpha) / a0])


def decode(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-f", "mp3", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(float)


def main():
    os.makedirs(OUT, exist_ok=True)
    heard = [decode(OLD)]
    for name, build in CANDIDATES.items():
        path = os.path.join(OUT, name + ".mp3")
        x = ms.leveled("castle", build(), path)
        got = decode(path)
        print(f"{name}: peak {20 * np.log10(np.abs(got).max()):.1f} dBFS, {ms.k_loudness(got):.1f} LUFS (400 ms block), {os.path.getsize(path)} bytes")
        assert np.abs(x).max() < 0.89, name + " would clip"
        heard.append(got)
    gap = lambda s: np.zeros(int(s * SR))
    parts = [gap(0.3), heard[0], gap(1.5), heard[1], gap(1.0), heard[2], gap(1.0), heard[3], gap(0.3)]
    ms.encode(lowpass_game(np.concatenate(parts)), os.path.join(OUT, "castle-compare.mp3"))


main()
