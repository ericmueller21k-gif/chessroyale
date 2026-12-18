#!/usr/bin/env python3
"""
The Stranger's Cyclone, drawn once (Eric, Dec 13: "he jumps behind the piece, starts spinning on the square where the piece was, turns
into a green lightning twister ... a green lightning theme, debris while he's spinning ... the pieces materialize from the twister";
"If you capture one, a poof"). The storm's own way (scripts/storm-art): drawn smooth offline, scaled down to the storm's pixel size,
put in one small palette with ordered dithering and hard see-through bands. The game only plays the frames back
(components/Stranger.tsx `Twister`, `Poof`).

  python3 scripts/cyclone-art/render.py <out-dir>                                   # the frames and a contact sheet
  python3 scripts/cyclone-art/render.py <out-dir> pack packages/app/src/characters  # and the two shipped sheets

The twister's sheet (`stranger-cyclone.webp`, COLS frames a row of W x H): OPEN frames (it rises out of the square, the debris lifting
with it), LOOP frames (it spins: one turn of its wisps a loop, so it loops; its lightning flickers), CLOSE frames (it winds down from
its top into the square, the debris flung off). All at FPS. Its foot (FOOT_X, FOOT_Y in the cell) sits on the square's middle.
The poof's sheet (`stranger-poof.webp`, POOF frames in one row of PW px): a green puff of smoke and sparks, out from the middle and gone.

Units: pixels of the storm's size (the board 201.6 px wide, a square 25.2). Needs numpy and Pillow.
"""
import math
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "storm-art"))
from render import pixel, samp, smooth, unit, volume  # noqa: E402

PXB = 250 / 1.24  # the storm's pixel size: its 250 px frame is the board and 12% each side
SQ = PXB / 8
W, H = 72, 100
FOOT_X, FOOT_Y = W / 2, H - 12
SS = 3
FPS = 12
OPEN, LOOP, CLOSE = 8, 12, 7
COLS = 9
PW = 48
POOF = 9
# Green lightning: near black to a hot white-green, and two browns for the debris (bits of the board).
PAL = [(6, 18, 12), (10, 36, 22), (14, 60, 34), (22, 90, 46), (34, 124, 58), (56, 160, 70), (92, 198, 88), (140, 228, 120), (196, 250, 180), (240, 255, 236), (58, 40, 26), (110, 78, 46)]
GREEN = PAL[:10]
STOPS = [(i / (len(GREEN) - 1), c) for i, c in enumerate(GREEN)]
TALL = 3.2 * SQ  # the funnel's height (px)
R0, R1 = 0.16 * SQ, 1.15 * SQ  # its radius at the foot and the top
VOL = volume((LOOP, 64, 96), 3, 16, 23, slope=1.0)
rng0 = np.random.default_rng(11)
# Debris: (height share, orbit beyond the funnel in px, phase, speed in turns a loop, size, brown or green-dark)
DEBRIS = [(rng0.uniform(0.05, 0.9), rng0.uniform(2.5, 10), rng0.random(), rng0.choice([1, 1, 2]), rng0.choice([1, 2, 2]), rng0.random() < 0.6) for _ in range(24)]


def ramp(v):
    v = np.clip(v, 0, 1)
    out = np.zeros(v.shape + (3,), np.float32)
    for (a, ca), (b, cb) in zip(STOPS, STOPS[1:]):
        m = (v >= a) & (v <= b)
        u = ((v - a) / (b - a))[m][:, None]
        out[m] = np.array(ca, np.float32) * (1 - u) + np.array(cb, np.float32) * u
    return out


def layer(w, h):
    return np.zeros((h * SS, w * SS, 4), np.float32)


def over(dst, rgb, a):
    """Straight-alpha `rgb` (H, W, 3) / `a` (H, W) over the premultiplied layer."""
    a = np.clip(a, 0, 1)[..., None]
    dst[..., :3] = rgb * a + dst[..., :3] * (1 - a)
    dst[..., 3:] = a + dst[..., 3:] * (1 - a)


def dot(dst, x, y, r, rgb, alpha):
    """A soft dot at (x, y) px (output size), radius r px."""
    h, w = dst.shape[:2]
    x0, x1 = int(max(0, (x - r - 1) * SS)), int(min(w, (x + r + 1) * SS))
    y0, y1 = int(max(0, (y - r - 1) * SS)), int(min(h, (y + r + 1) * SS))
    if x1 <= x0 or y1 <= y0:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1]
    d = np.hypot((xx + 0.5) / SS - x, (yy + 0.5) / SS - y)
    a = alpha * (1 - smooth(r * 0.55, r, d))
    sub = dst[y0:y1, x0:x1]
    over(sub, np.broadcast_to(np.array(rgb, np.float32), a.shape + (3,)), a)


def chip(dst, x, y, s, rgb, alpha):
    """A hard little chip of debris (s px)."""
    h, w = dst.shape[:2]
    x0, y0 = int((x - s / 2) * SS), int((y - s / 2) * SS)
    x1, y1 = max(x0 + 1, int((x + s / 2) * SS)), max(y0 + 1, int((y + s / 2) * SS))
    x0, x1, y0, y1 = max(0, x0), min(w, x1), max(0, y0), min(h, y1)
    if x1 <= x0 or y1 <= y0:
        return
    sub = dst[y0:y1, x0:x1]
    over(sub, np.broadcast_to(np.array(rgb, np.float32), sub.shape[:2] + (3,)), np.full(sub.shape[:2], alpha, np.float32))


def line(dst, ax, ay, bx, by, r, rgb, alpha):
    n = max(2, int(math.hypot(bx - ax, by - ay) * 3))
    for k in range(n + 1):
        u = k / n
        dot(dst, ax + (bx - ax) * u, ay + (by - ay) * u, r, rgb, alpha)


def bolt(dst, pts, core, glow):
    """A jagged bolt along the points (output px): a thin glow, then a hot, hard core."""
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        line(dst, ax, ay, bx, by, 1.5, GREEN[6], 0.3 * glow)
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        line(dst, ax, ay, bx, by, 0.6, GREEN[9], core)


def axis(hs, t):
    """The funnel's middle at height share `hs` (0 its foot, 1 its top), t in loops: it sways, more toward its top."""
    return FOOT_X + 2.4 * np.sin(2 * math.pi * (hs * 0.9 + t)) * hs ** 1.2


def radius(hs):
    return R0 + (R1 - R0) * hs ** 1.5


def funnel(dst, t, top=1.0, low=0.0, scale=1.0, bright=1.0):
    """The twister's body from height share `low` to `top` (its foot to its tip), at `scale` of its width, t in loops."""
    h, w = dst.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    px, py = (xx + 0.5) / SS, (yy + 0.5) / SS
    hs = (FOOT_Y - py) / TALL
    r = radius(np.clip(hs, 0, 1)) * scale
    dx = px - axis(np.clip(hs, 0, 1), t)
    inside = (hs >= low) & (hs <= top) & (np.abs(dx) < r)
    # (A ragged edge: the wind tearing at it, turning with it.)
    rag = samp(VOL, (hs * 1.3 - t) % 1.0, (np.sign(dx) * 0.25 + 0.5 + t * 0.5) % 1.0, t)
    r = r * (1 + 0.14 * np.tanh(rag))
    inside = (hs >= low) & (hs <= top) & (np.abs(dx) < r)
    s = np.clip(dx / np.maximum(r, 1e-3), -1, 1)
    th = np.arcsin(s)  # the front half: -pi/2 .. pi/2 across it
    depth = np.cos(th)
    # Its wisps: streaks round it that climb as they go (a helix), turning one period a loop.
    u = (th / (2 * math.pi) + hs * 1.6 - t) % 1.0
    v = hs * 2.2 % 1.0
    n = unit(samp(VOL, u, v, t), 1.1)
    streak = 0.5 + 0.5 * np.sin(2 * math.pi * (u * 5 + n * 0.8))
    lit = (0.35 + 0.65 * depth) * (0.45 + 0.55 * streak) * (0.6 + 0.4 * n)
    # Lighter near its foot where it grinds the square, and at its rim's lip at the top.
    lit = lit + 0.25 * smooth(0.15, 0.0, hs) + 0.2 * smooth(top - 0.08, top, hs)
    edge = smooth(1.0, 0.6, np.abs(s))
    # (See-through between its wisps, so the board shows through it a little.)
    a = np.where(inside, edge * (0.35 + 0.65 * streak) * smooth(low - 0.02, low + 0.06, hs) * smooth(top + 0.02, top - 0.06, hs), 0)
    # Its haze: the wind round it, wider and faint, turning faster.
    hz = (np.abs(dx) < r * 1.45) & (hs >= low) & (hs <= top * 1.02)
    swirl = 0.5 + 0.5 * np.sin(2 * math.pi * (hs * 3.2 - t * 2 + dx / np.maximum(r, 1e-3) * 0.6))
    ha = np.where(hz & ~inside, 0.28 * swirl * smooth(1.45, 1.0, np.abs(dx) / np.maximum(r, 1e-3)) * smooth(top * 1.02, top * 0.9, hs), 0)
    over(dst, ramp(np.full(hs.shape, 0.55, np.float32)), ha)
    over(dst, ramp(np.clip(lit * bright, 0, 1) * 0.95), a)


def dust(dst, t, amount=1.0, spread=1.0):
    """The swirl of dust round its foot: a ring of puffs turning on the square."""
    for k in range(14):
        ph = k / 14 + t
        rr = (0.55 + 0.25 * math.sin(k * 2.3)) * SQ * spread
        x = FOOT_X + rr * math.cos(2 * math.pi * ph)
        y = FOOT_Y + 0.28 * rr * math.sin(2 * math.pi * ph)
        front = math.sin(2 * math.pi * ph) > 0
        dot(dst, x, y, 2.6 + 1.2 * math.sin(k * 1.7 + t * 6), GREEN[4] if front else GREEN[2], (0.55 if front else 0.35) * amount)


def debris(dst, t, top=1.0, fling=0.0, behind=True):
    """The bits of the board round it, behind it or in front (sin of their angle), up to height share `top`; `fling`, 0..1: flung off."""
    for i, (hs, off, ph, spd, size, brown) in enumerate(DEBRIS):
        if hs > top:
            continue
        ang = 2 * math.pi * (ph + spd * t)
        back = math.sin(ang) < 0
        if back != behind:
            continue
        R = radius(hs) + off + fling * (12 + 10 * (i % 3))
        x = axis(hs, t) + R * math.cos(ang)
        y = FOOT_Y - hs * TALL + 0.25 * R * math.sin(ang) + fling * fling * 14
        col = PAL[11] if brown and not back else PAL[10] if brown else GREEN[1 if back else 3]
        chip(dst, x, y, size + 1, col, (0.55 if back else 1.0) * (1 - fling))
        if not back and not brown:
            chip(dst, x - 0.5, y - 0.5, 1, GREEN[7], 0.8 * (1 - fling))


def lightning(dst, t, frame, amount=1.0):
    """Its lightning: a few jagged bolts crawling over it and leaping off, new every frame (some frames darker)."""
    r = np.random.default_rng(1000 + frame)
    n = int(round((1 + r.integers(0, 3)) * amount))
    for _ in range(n):
        hs = r.uniform(0.15, 0.95)
        x = axis(hs, t) + r.uniform(-0.6, 0.6) * radius(hs)
        y = FOOT_Y - hs * TALL
        pts = [(x, y)]
        dirx = r.choice([-1, 1])
        for k in range(int(r.integers(3, 6))):
            # (Sharp zigzags: each step turns hard the other way up or down.)
            x += dirx * r.uniform(2.5, 5.5)
            y += (1 if k % 2 else -1) * r.uniform(1.5, 4.5) + r.uniform(0, 1.5)
            pts.append((x, y))
        bolt(dst, pts, 0.95, 1.0)
        # (Now and then a fork off its middle.)
        if len(pts) > 3 and r.random() < 0.5:
            mx, my = pts[len(pts) // 2]
            bolt(dst, [(mx, my), (mx + dirx * r.uniform(2, 4), my + r.uniform(3, 6)), (mx + dirx * r.uniform(4, 7), my + r.uniform(5, 9))], 0.8, 0.7)


def finish(dst, w, h, x0=0):
    small = (dst.reshape(h, SS, w, SS, 4).mean(axis=(1, 3)))
    a = np.clip(small[..., 3], 0, 1)
    rgb = np.where(a[..., None] > 1e-4, small[..., :3] / np.maximum(a[..., None], 1e-4), 0)
    img = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8), "RGBA")
    return pixel(img, PAL, x0)


def twister_frame(kind, j):
    """One frame of the twister: `open` (j of OPEN, rising), `loop` (j of LOOP) or `close` (j of CLOSE, winding down)."""
    dst = layer(W, H)
    if kind == "loop":
        t = j / LOOP
        g, top, fling, amount = 1.0, 1.0, 0.0, 1.0
    elif kind == "open":
        g = smooth(0, 1, (j + 1) / OPEN)
        t = (j - OPEN) / LOOP
        top, fling, amount = 0.15 + 0.85 * g, 0.0, g
    else:
        g = 1 - (j + 1) / (CLOSE + 1)
        t = j / LOOP
        top, fling, amount = max(0.04, g), 1 - g, g
    glow = np.zeros_like(dst)
    debris(dst, t, top * 1.05, fling, behind=True)
    dust(dst, t, 0.6 + 0.4 * amount, 0.8 + 0.4 * (1 - g) if kind == "close" else 0.6 + 0.4 * g)
    funnel(dst, t, top=top, scale=(0.45 + 0.55 * g), bright=0.85 + 0.15 * amount)
    debris(dst, t, top * 1.05, fling, behind=False)
    lightning(dst, t, (0 if kind == "open" else 100 if kind == "loop" else 200) + j, amount)
    del glow
    return finish(dst, W, H)


def poof_frame(j):
    """One frame of the poof: puffs of green smoke out from the middle, sparks flying, gone by the last."""
    dst = layer(PW, PW)
    c = PW / 2
    u = (j + 1) / POOF
    r = np.random.default_rng(7)
    for k in range(10):
        ang = 2 * math.pi * k / 10 + r.uniform(-0.2, 0.2)
        dist = (2 + 13 * smooth(0, 1, u)) * (0.75 + 0.5 * r.random())
        size = (3 + 5 * smooth(0, 0.6, u)) * (1 - 0.6 * smooth(0.6, 1.0, u))
        x, y = c + dist * math.cos(ang), c + dist * math.sin(ang) * 0.85 - 4 * u
        dot(dst, x, y, size, GREEN[3 + (k % 3)], 0.8 * (1 - smooth(0.55, 1.0, u)))
        dot(dst, x - size * 0.25, y - size * 0.3, size * 0.55, GREEN[7], 0.5 * (1 - smooth(0.45, 0.9, u)))
    if u < 0.35:
        dot(dst, c, c, 7 * (1 - u * 2), GREEN[9], 0.9)
    for k in range(9):
        ang = 2 * math.pi * r.random()
        dist = 4 + 20 * u * (0.6 + 0.6 * r.random())
        dot(dst, c + dist * math.cos(ang), c + dist * math.sin(ang) - 3 * u, 0.9, GREEN[9], 1.0 * (1 - smooth(0.6, 1.0, u)))
    return finish(dst, PW, PW)


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    frames = [twister_frame("open", j) for j in range(OPEN)] + [twister_frame("loop", i) for i in range(LOOP)] + [twister_frame("close", j) for j in range(CLOSE)]
    for i, f in enumerate(frames):
        f.save(os.path.join(out, f"twister-{i:02d}.png"))
    poofs = [poof_frame(j) for j in range(POOF)]
    for i, f in enumerate(poofs):
        f.save(os.path.join(out, f"poof-{i:02d}.png"))
    # A contact sheet over the board's colors (two squares under the twister's foot), four times its size, to look at.
    tile = Image.new("RGBA", (W, H), (36, 32, 48, 255))
    for r in range(H // int(SQ) + 2):
        for cc in range(W // int(SQ) + 2):
            col = (240, 217, 181, 255) if (r + cc) % 2 == 0 else (181, 136, 99, 255)
            x0 = int(FOOT_X - SQ / 2 + (cc - 1) * SQ)
            y0 = int(FOOT_Y - SQ / 2 - (r - 1) * SQ)
            tile.paste(col, (max(0, x0), max(0, y0), max(0, min(W, int(x0 + SQ))), max(0, min(H, int(y0 + SQ)))))
    rows = (len(frames) + COLS - 1) // COLS
    sheet = Image.new("RGBA", (COLS * W, rows * H + PW), (20, 20, 24, 255))
    for i, f in enumerate(frames):
        cell = tile.copy()
        cell.alpha_composite(f)
        sheet.paste(cell, ((i % COLS) * W, (i // COLS) * H))
    for i, f in enumerate(poofs):
        cell = Image.new("RGBA", (PW, PW), (181, 136, 99, 255))
        cell.alpha_composite(f)
        sheet.paste(cell, (i * PW, rows * H))
    sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(os.path.join(out, "contact.png"))
    if len(sys.argv) > 3 and sys.argv[2] == "pack":
        dest = sys.argv[3]
        tw = Image.new("RGBA", (COLS * W, rows * H), (0, 0, 0, 0))
        for i, f in enumerate(frames):
            tw.paste(f, ((i % COLS) * W, (i // COLS) * H))
        strip = Image.new("RGBA", (POOF * PW, PW), (0, 0, 0, 0))
        for i, f in enumerate(poofs):
            strip.paste(f, (i * PW, 0))
        for name, im in (("stranger-cyclone.webp", tw), ("stranger-poof.webp", strip)):
            im.save(os.path.join(dest, name), "WEBP", lossless=True, quality=100, method=6)
            print(name, im.size, os.path.getsize(os.path.join(dest, name)) // 1024, "KB")
    print(f"twister: {W} x {H}, foot ({FOOT_X}, {FOOT_Y}), open {OPEN}, loop {LOOP}, close {CLOSE} at {FPS} a second, {COLS} a row; poof: {PW} px, {POOF} frames")


if __name__ == "__main__":
    main()
