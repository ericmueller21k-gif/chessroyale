#!/usr/bin/env python3
"""
The Stranger's Gravity Well, drawn once (Eric, Dec 10: "a black light style ... beam of light, same style of light that we use for the
hidden boss ... these purple things are shooting out from different directions, and then it starts forming this bubble ... you could
see inside of this bubble a bit ... a spherical spinning ... it starts dissipating from the base of the board and works its way up until
it reaches just the tip"). The storm's own way (scripts/storm-art): drawn smooth offline, scaled down to the storm's pixel size, put in
one small palette with ordered dithering and hard see-through bands. The game only plays the frames back (components/Stranger.tsx
`WellDome`, `WellOrb`).

  python3 scripts/well-art/render.py <out-dir>                    # the frames (dome-NN.png, orb-NN.png) and a contact sheet
  python3 scripts/well-art/render.py <out-dir> pack packages/app/src/characters   # and the two shipped sheets

The dome's sheet (`stranger-well.webp`, COLS frames a row of W x H): OPEN frames (the beams shoot up out of the board one after
another, the bubble swells out from the middle to the whole board), LOOP frames (it spins: one meridian's step a loop, so it loops),
FADE frames (it goes from the board up to its tip). All at FPS. The orb's sheet (`stranger-well-orb.webp`, cells of ORB px in one row):
ORB_LOOP frames of the orb in the air, then ORB_SINK frames of it forcing its way into the board, the last one the lit pit it leaves.
The ripple's sheet (`stranger-well-ripple.webp`, COLS frames a row, each the board's size): RIP frames of one ring running out from
the board's center, in the dome's own texture.

Units: the board is 1 wide, centered on (0, 0), y down. The frame is the board, MARGIN past it left, right and below, and TOP above
(the dome's tip rises over the board's far edge). Needs numpy and Pillow.
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "storm-art"))
from render import pixel, samp, smooth, unit, volume  # noqa: E402

MARGIN, TOP = 0.12, 0.2
PXB = 250 / (1 + 2 * MARGIN)  # the storm's pixel size: its 250 px frame is the board and 12% each side
W = 250
H = int(round((TOP + 1 + MARGIN) * PXB))
SS = 3
FPS = 12
OPEN, LOOP, FADE = 14, 12, 10
COLS = 6
MERIDIANS = 12
# The dome: its foot a rounded square just past the board's corners, its tip lifted up the screen (the board is seen from above and a
# little in front, so a point's height shows as a shift up).
N_SQ = 4.0
R = 0.6
LIFT = 0.5
# Black light: deep violet to a hot white-violet.
PAL = [(20, 0, 48), (44, 4, 96), (72, 8, 148), (104, 20, 200), (136, 40, 240), (168, 72, 255), (196, 112, 255), (220, 160, 255), (240, 208, 255), (255, 244, 255)]
STOPS = [(i / (len(PAL) - 1), c) for i, c in enumerate(PAL)]

ORB = 48
ORB_LOOP, ORB_SINK = 4, 8
# The ripple (Eric, Dec 10, on the first cut's plain purple rings: "true to how the actual dome looks ... not like a solid purple when
# they pulse out ... a little character or texture"): RIP frames of one ring running out from the board's center to its corners, in a
# cell the board's size, made of the dome's own skin: its wisps as streaks along the ring, a bead where each meridian crosses it, a
# thin dithered wake behind it.
RIP = 12
RIP_PX = int(round(PXB))

NTH, NPH = 2600, 640
_th = (np.arange(NTH, dtype=np.float32) + 0.5) / NTH * 2 * math.pi
_ph = (np.arange(NPH, dtype=np.float32) + 0.5) / NPH * (math.pi / 2)
TH, PH = np.meshgrid(_th, _ph)
RHO = R / (np.abs(np.cos(TH)) ** N_SQ + np.abs(np.sin(TH)) ** N_SQ) ** (1 / N_SQ)
VOL_A = volume((LOOP, 96, 192), 3, 14, 7, slope=1.1)
VOL_B = volume((LOOP, 64, 128), 2, 7, 19, slope=1.0)
rng0 = np.random.default_rng(5)
SPARKS = [(rng0.integers(0, MERIDIANS), rng0.random(), 0.5 + rng0.random()) for _ in range(26)]


def to_px(x, y):
    """Board units -> the drawing's pixels (at SS)."""
    return (x + 0.5 + MARGIN) * PXB * SS, (y + 0.5 + TOP) * PXB * SS


def ramp(v):
    v = np.clip(v, 0, 1)
    out = np.zeros(v.shape + (3,), np.float32)
    for (a, ca), (b, cb) in zip(STOPS, STOPS[1:]):
        m = (v >= a) & (v <= b)
        u = ((v - a) / (b - a))[m][:, None]
        out[m] = np.array(ca, np.float32) * (1 - u) + np.array(cb, np.float32) * u
    return out


def shell(t, scale=1.0, cut=None, strength=1.0):
    """The dome's skin at loop time t (0..1), as light added up on the drawing: its meridians and rings turning, wisps streaming round
    it, sparks climbing it, its far side fainter. `scale`: its size (the swelling); `cut`: the height (0 at the board, 1 the tip) below
    which it has gone, with a bright ragged edge there."""
    spin = t * 2 * math.pi / MERIDIANS
    step = 2 * math.pi / MERIDIANS
    d = np.abs(((TH - spin + step / 2) % step) - step / 2)
    mer = np.exp(-((d / 0.03) ** 2))
    lat = sum(np.exp(-(((PH - c) / w) ** 2)) * g for c, w, g in ((0.015, 0.03, 1.6), (0.42, 0.022, 1.0), (0.82, 0.024, 1.0), (1.16, 0.03, 1.0)))
    wis = unit(samp(VOL_A, TH / (2 * math.pi) * 2 - t, PH / (math.pi / 2) * 5.0, t), 1.3)
    wis = smooth(0.76, 0.96, wis)
    haze = unit(samp(VOL_B, TH / (2 * math.pi) * 2 + t, PH / (math.pi / 2) * 0.8, t))
    v = 0.03 + 0.04 * haze + 1.0 * mer + 0.55 * lat + 0.6 * wis
    # Sparks: bright beads climbing the meridians.
    for m, off, speed in SPARKS:
        dth = np.abs(((TH - spin - m * step + math.pi) % (2 * math.pi)) - math.pi)
        up = ((off + t * round(speed)) % 1.0) * (math.pi / 2)
        v = v + 2.2 * np.exp(-((dth / 0.02) ** 2) - ((PH - up) / 0.03) ** 2)
    # The tip's glow.
    v = v + 0.9 * np.exp(-(((math.pi / 2 - PH) / 0.2) ** 2))
    # The far side (toward the top of the screen) fainter: you look into the bubble.
    v = v * np.where(np.sin(TH) < 0, 0.5, 1.0)
    if cut is not None:
        h = PH / (math.pi / 2)
        rag = 0.03 * samp(VOL_B, TH / (2 * math.pi) * 4, h * 0.5, t)
        edge = cut + rag
        v = np.where(h < edge, 0.0, v + 2.4 * np.exp(-(((h - edge) / 0.035) ** 2)))
    # (Each sample stands for its patch of the skin.)
    v = v * np.cos(PH) * (RHO / R) * strength
    x = RHO * np.cos(PH) * np.cos(TH) * scale
    y = (RHO * np.cos(PH) * np.sin(TH) - LIFT * R * np.sin(PH)) * scale
    px, py = to_px(x, y)
    acc = np.zeros((H * SS, W * SS), np.float32)
    ix = np.clip(px.astype(np.int32), 0, W * SS - 1)
    iy = np.clip(py.astype(np.int32), 0, H * SS - 1)
    np.add.at(acc, (iy.ravel(), ix.ravel()), v.ravel())
    # (Per drawing pixel, whatever the swelling's size.)
    return acc * (W * SS * H * SS) / (NTH * NPH) * 0.55 * max(scale, 0.2) ** 2


def grid():
    ys, xs = np.mgrid[0 : H * SS, 0 : W * SS].astype(np.float32)
    return (xs + 0.5) / (PXB * SS) - 0.5 - MARGIN, (ys + 0.5) / (PXB * SS) - 0.5 - TOP


GX, GY = grid()


def shaft(x0, y0, x1, y1, width, grown=1.0, foot=0.25):
    """A beam of light from (x0, y0) to (x1, y1) (the hidden boss's light's shape: a narrow foot, wider and softer the further it
    goes), `grown` of its length out."""
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy)
    ux, uy = dx / L, dy / L
    along = ((GX - x0) * ux + (GY - y0) * uy) / L
    side = np.abs((GX - x0) * -uy + (GY - y0) * ux)
    half = width * (foot + (1 - foot) * np.clip(along, 0, 1))
    q = np.clip(side / half, 0, 1)
    body = (1 - q * q) ** 2
    core = np.exp(-((side / (half * 0.3)) ** 2))
    tip = smooth(grown, grown - 0.16, along)
    return (0.6 * body + 0.9 * core) * tip * (along > 0) * (1 - 0.45 * np.clip(along, 0, 1))


def ground(scale, t, level=1.0):
    """The light on the board itself: a pool where the orb went in, and the dome's foot lit from inside."""
    r = np.hypot(GX, GY)
    pool = np.exp(-((r / (0.06 + 0.05 * scale)) ** 2))
    sq = (np.abs(GX) ** N_SQ + np.abs(GY) ** N_SQ) ** (1 / N_SQ) / (R * max(scale, 1e-3))
    foot = np.exp(-(((sq - 0.97) / 0.05) ** 2)) * (0.75 + 0.25 * unit(samp(VOL_B, np.arctan2(GY, GX) / (2 * math.pi) * 3 - t, r * 0, t)))
    return level * (0.9 * pool + (0.55 * foot if scale > 0 else 0))


# The beams: where each one points on the dome (its way round, its height), and the frame it leaves the board at.
BEAMS = [(-1.57, 1.45, 0.0), (-0.5, 0.9, 1.0), (-2.7, 0.8, 1.8), (0.7, 0.55, 2.6), (2.5, 0.6, 3.3), (-1.2, 0.45, 4.0), (-2.0, 1.1, 4.6), (1.6, 0.35, 5.2), (-0.1, 1.2, 5.8), (3.0, 1.0, 6.3)]


def beam_end(th, ph):
    rho = R / (abs(math.cos(th)) ** N_SQ + abs(math.sin(th)) ** N_SQ) ** (1 / N_SQ)
    return rho * math.cos(ph) * math.cos(th), rho * math.cos(ph) * math.sin(th) - LIFT * R * math.sin(ph)


def finish(acc):
    """Light added up -> a picture: its brightness to the palette's ramp and to how see-through it is, then the storm's pixel pass."""
    v = 1 - np.exp(-acc)
    rgb = ramp(np.clip(v * 1.05, 0, 1))
    al = np.clip(v * 1.5, 0, 1)
    img = Image.fromarray(np.dstack([rgb, al[..., None] * 255]).astype(np.uint8), "RGBA")
    img = img.filter(ImageFilter.GaussianBlur(0.8)).resize((W, H), Image.BOX)
    return pixel(img, PAL, 0)


def open_frame(j):
    """The opening's frame j: the beams out of the board one after another, each to its place on the dome; from the fifth frame the
    bubble swelling from the middle to the whole board as the beams thin into it."""
    t = ((j - OPEN) / LOOP) % 1.0
    acc = np.zeros((H * SS, W * SS), np.float32)
    grow = min(1.0, max(0.0, (j - 4) / (OPEN - 1 - 4)))
    scale = 0.12 + 0.88 * (1 - (1 - grow) ** 2.2) if j >= 4 else 0.0
    fade = 1 - smooth(OPEN - 6, OPEN - 0.5, j)
    for k, (th, ph, at) in enumerate(BEAMS):
        if j < at:
            continue
        ex, ey = beam_end(th, ph)
        flick = 0.8 + 0.2 * math.sin(j * 2.1 + k * 1.7)
        acc += shaft(0, 0, ex, ey, 0.05 if k else 0.075, grown=min(1.16, (j - at + 1) / 2.4 * 1.16)) * 1.7 * flick * fade
    acc += ground(scale, t, level=min(1.0, (j + 1) / 3))
    if scale > 0:
        acc += shell(t, scale=scale, strength=0.55 + 0.45 * grow)
    return finish(acc)


def loop_frame(i):
    t = i / LOOP
    acc = shell(t) + ground(1.0, t) + shaft(0, 0, 0, -LIFT * R, 0.07) * (0.55 + 0.1 * math.sin(i / LOOP * 2 * math.pi * 2))
    return finish(acc)


def fade_frame(j):
    """The fade's frame j: gone from the board upward, a bright ragged edge climbing to the tip; the last frame a glint there."""
    t = (j / LOOP) % 1.0
    u = (j + 1) / FADE
    cut = 1.08 * u**1.25
    acc = shell(t, cut=cut) + ground(1.0, t, level=max(0.0, 1 - u * 3))
    # (The light in the middle goes up with it.)
    foot = min(0.98, cut)
    acc += shaft(0, -LIFT * R * foot, 0, -LIFT * R, 0.07 * (1 - 0.6 * u)) * 0.6 * (1 - u)
    if j >= FADE - 3:
        k = (j - (FADE - 3)) / 2
        tx, ty = 0.0, -LIFT * R
        r = np.hypot(GX - tx, GY - ty)
        star = np.exp(-((r / (0.035 * (1.2 - 0.6 * k))) ** 2)) + 0.8 * np.exp(-((np.abs(GX - tx) / 0.006) ** 2) - ((GY - ty) / (0.09 * (1 - 0.5 * k))) ** 2) + 0.8 * np.exp(-((np.abs(GY - ty) / 0.006) ** 2) - ((GX - tx) / (0.09 * (1 - 0.5 * k))) ** 2)
        acc += star * 2.2 * (1 - 0.55 * k)
    return finish(acc)


# ---------------------------------------------------------------- the orb


def orb_cell(paint):
    s = 4
    ys, xs = np.mgrid[0 : ORB * s, 0 : ORB * s].astype(np.float32)
    x = (xs + 0.5) / s - ORB / 2
    y = (ys + 0.5) / s - ORB / 2
    acc, dark = paint(x, y)
    v = 1 - np.exp(-acc)
    rgb = ramp(np.clip(v * 1.05, 0, 1))
    al = np.clip(v * 1.7, 0, 1)
    # (The pit's dark: the palette's deepest, solid, under the light.)
    rgb = rgb * al[..., None] + np.array(PAL[0], np.float32) * (1 - al[..., None]) * (dark[..., None] > 0)
    al = np.clip(al + dark * (1 - al), 0, 1)
    img = Image.fromarray(np.dstack([rgb / np.maximum(al[..., None], 1e-3) * (al[..., None] > 0), al[..., None] * 255]).clip(0, 255).astype(np.uint8), "RGBA")
    return pixel(img.resize((ORB, ORB), Image.BOX), PAL, 0)


def orb_loop(i):
    """The orb in the air: a small hot ball, a soft glow round it, a glint turning."""

    def paint(x, y):
        r = np.hypot(x, y)
        a = i * math.pi / 8
        ca, sa = math.cos(a), math.sin(a)
        u, w = x * ca + y * sa, -x * sa + y * ca
        glint = np.exp(-((u / 0.7) ** 2) - (w / 5.5) ** 2) + np.exp(-((w / 0.7) ** 2) - (u / 5.5) ** 2)
        return 3.2 * np.exp(-((r / 3.1) ** 2)) + 0.55 * np.exp(-((r / (7.5 + (i % 2))) ** 2)) + 0.6 * glint, r * 0

    return orb_cell(paint)


def orb_sink(j):
    """It forces its way into the board: pressed flat, the board dented dark under it and cracking, sparks thrown out, then a lit pit."""
    u = j / (ORB_SINK - 1)
    rng = np.random.default_rng(11)
    cracks = [(rng.random() * 2 * math.pi, 7 + rng.random() * 9) for _ in range(7)]
    sparks = [(rng.random() * 2 * math.pi, 6 + rng.random() * 12) for _ in range(9)]

    def paint(x, y):
        yy = y * 1.5  # the pit lies on the board, seen from a little in front
        r = np.hypot(x, yy)
        pit_r = 2.5 + 6.5 * min(1.0, u * 1.6)
        dark = smooth(pit_r + 0.6, pit_r - 0.6, r) * min(1.0, u * 3)
        acc = 1.4 * np.exp(-(((r - pit_r) / 1.1) ** 2)) * min(1.0, u * 3)
        ang = np.arctan2(yy, x)
        for a, ln in cracks:
            d = np.abs(((ang - a + math.pi) % (2 * math.pi)) - math.pi) * r
            reach = pit_r + ln * min(1.0, u * 1.8)
            line = (d < 0.55) & (r > pit_r) & (r < reach)
            dark = np.maximum(dark, line * 0.9)
            acc = acc + 0.5 * np.exp(-((d / 0.9) ** 2)) * (r > pit_r) * (r < reach) * (1 - u * 0.6)
        # The orb itself: pressed wide and flat, sinking, gone by the fifth frame; then the pit's own glow.
        sq = 1 + 1.4 * min(1.0, u * 2.5)
        ob = np.hypot(x / sq, (y - 2.5 * u) * sq)
        acc = acc + 3.4 * np.exp(-((ob / 3.1) ** 2)) * max(0.0, 1 - u * 1.9) + 1.3 * np.exp(-((r / (pit_r * 0.55)) ** 2)) * u
        # The burst as it breaks through, and its sparks.
        acc = acc + 1.6 * np.exp(-((r / (5 + 16 * u)) ** 2)) * max(0.0, 1 - abs(u - 0.3) * 4)
        for a, far in sparks:
            sx, sy = math.cos(a) * far * u * 1.3, math.sin(a) * far * u * 1.3 / 1.5 - 9 * u * (1 - u)
            acc = acc + 2.2 * np.exp(-(((x - sx) ** 2 + (y - sy) ** 2) / 0.8)) * max(0.0, 1 - u * 1.15) * (u > 0.1)
        return acc, dark

    return orb_cell(paint)


def ripple_frame(j):
    s = SS
    n = RIP_PX * s
    ys, xs = np.mgrid[0:n, 0:n].astype(np.float32)
    x = (xs + 0.5) / n - 0.5
    y = (ys + 0.5) / n - 0.5
    r = np.hypot(x, y)
    th = np.arctan2(y, x)
    u = (j + 0.5) / RIP
    at = 0.03 + (1 - (1 - u) ** 1.5) * (math.hypot(0.5, 0.5) - 0.03)
    t = j / RIP
    width = 0.022 * (1 - 0.45 * u) + 0.004
    # (Its streaks: the dome's wisps, laid along the ring and drifting round it as it runs out.)
    wis = smooth(0.35, 0.8, unit(samp(VOL_A, th / (2 * math.pi) * 2 - t * 0.5, r * 2.5, t), 1.3))
    haze = unit(samp(VOL_B, th / (2 * math.pi) * 3 + t * 0.5, r * 1.5, t))
    step = 2 * math.pi / MERIDIANS
    d = np.abs(((th + step / 2) % step) - step / 2) * r
    bead = np.exp(-((d / 0.012) ** 2))
    ring = np.exp(-(((r - at) / width) ** 2))
    wake = np.exp(-np.clip(at - r, 0, None) / 0.05) * (r < at) * (r > at - 0.16)
    acc = ring * (0.25 + 1.5 * wis + 1.9 * bead) + wake * (0.1 * haze + 0.3 * wis * haze + 0.25 * bead)
    acc = acc * (1 - u) ** 0.6 * 1.5
    v = 1 - np.exp(-acc)
    img = Image.fromarray(np.dstack([ramp(np.clip(v * 1.05, 0, 1)), np.clip(v * 1.5, 0, 1)[..., None] * 255]).astype(np.uint8), "RGBA")
    return pixel(img.filter(ImageFilter.GaussianBlur(0.8)).resize((RIP_PX, RIP_PX), Image.BOX), PAL, 0)


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    frames = [open_frame(j) for j in range(OPEN)] + [loop_frame(i) for i in range(LOOP)] + [fade_frame(j) for j in range(FADE)]
    for i, f in enumerate(frames):
        f.save(os.path.join(out, f"dome-{i:02d}.png"))
    orbs = [orb_loop(i) for i in range(ORB_LOOP)] + [orb_sink(j) for j in range(ORB_SINK)]
    for i, f in enumerate(orbs):
        f.save(os.path.join(out, f"orb-{i:02d}.png"))
    rips = [ripple_frame(j) for j in range(RIP)]
    for i, f in enumerate(rips):
        f.save(os.path.join(out, f"ripple-{i:02d}.png"))
    # A contact sheet over the board's colors, to look at.
    bx, by, bs = int(MARGIN * PXB), int(TOP * PXB), PXB / 8
    back = Image.new("RGBA", (W, H), (36, 32, 48, 255))
    for r in range(8):
        for c in range(8):
            col = (240, 217, 181, 255) if (r + c) % 2 == 0 else (181, 136, 99, 255)
            back.paste(col, (int(bx + c * bs), int(by + r * bs), int(bx + (c + 1) * bs), int(by + (r + 1) * bs)))
    sheet = Image.new("RGBA", (COLS * W, ((len(frames) + COLS - 1) // COLS) * H + ORB * 2 + 2 * H), (36, 32, 48, 255))
    for i, f in enumerate(frames):
        cell = back.copy()
        cell.alpha_composite(f)
        sheet.paste(cell, ((i % COLS) * W, (i // COLS) * H))
    for i, f in enumerate(orbs):
        cell = Image.new("RGBA", (ORB * 2, ORB * 2), (210, 176, 140, 255))
        cell.alpha_composite(f.resize((ORB * 2, ORB * 2), Image.NEAREST))
        sheet.paste(cell, (i * ORB * 2, sheet.height - ORB * 2))
    for i, f in enumerate(rips):
        cell = back.copy()
        cell.alpha_composite(f, (bx, by))
        sheet.paste(cell, ((i % COLS) * W, ((len(frames) + COLS - 1) // COLS + i // COLS) * H))
    sheet.save(os.path.join(out, "contact.png"))
    if len(sys.argv) > 3 and sys.argv[2] == "pack":
        dest = sys.argv[3]
        rows = (len(frames) + COLS - 1) // COLS
        dome = Image.new("RGBA", (COLS * W, rows * H), (0, 0, 0, 0))
        for i, f in enumerate(frames):
            dome.paste(f, ((i % COLS) * W, (i // COLS) * H))
        strip = Image.new("RGBA", (len(orbs) * ORB, ORB), (0, 0, 0, 0))
        for i, f in enumerate(orbs):
            strip.paste(f, (i * ORB, 0))
        rip = Image.new("RGBA", (COLS * RIP_PX, ((RIP + COLS - 1) // COLS) * RIP_PX), (0, 0, 0, 0))
        for i, f in enumerate(rips):
            rip.paste(f, ((i % COLS) * RIP_PX, (i // COLS) * RIP_PX))
        for name, im in (("stranger-well.webp", dome), ("stranger-well-orb.webp", strip), ("stranger-well-ripple.webp", rip)):
            im.save(os.path.join(dest, name), "WEBP", lossless=True, quality=100, method=6)
            print(name, im.size, os.path.getsize(os.path.join(dest, name)) // 1024, "KB")
    print(f"dome: {W} x {H}, open {OPEN}, loop {LOOP}, fade {FADE} at {FPS} a second; orb: {ORB} px, loop {ORB_LOOP}, sink {ORB_SINK}; ripple: {RIP_PX} px, {RIP} frames")


if __name__ == "__main__":
    main()
