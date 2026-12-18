"""The dressed west gate and its card, drawn to scale:
`python3 scripts/dungeon-stills/draw-gate.py <town bake dir> <real street stills dir> <out dir>`

- <town bake dir>: the output of `npx tsx scripts/bake-town.ts <dir>` (the town's own pictures and their manifest). The gate,
  the wall beside it and the Colosseum's ring are cut from it, so the stone is the game's.
- <real street stills dir>: 1-street-phone.png and 1-street-computer.png of branch stills/town-shop-mockup, real screenshots
  of the town. Their bar, side menu and right column are pasted in as they are; the town's box is drawn here.

Writes 6-gate-art.png (the gate's art today and dressed, both blink frames) and 7-gate-in-town.png (the phone's and the
computer's view with the card). A mockup: the dress, the beam, the card and the minimap's mark do not exist in the game yet.
"""
import glob
import json
import math
import os
import random
import sys
from PIL import Image, ImageDraw, ImageFilter
from ui import UI, sheet, rgba, INTER

BAKE, REAL, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
HERE = os.path.dirname(os.path.abspath(__file__))
PLAN = json.load(open(os.path.join(HERE, "../../packages/app/src/town/street-plan.json")))
MAN = json.load(open(glob.glob(f"{BAKE}/manifest.*.json")[0]))


def baked(name):
    f, x, y, w, h = MAN["pictures"][name][:5]
    return Image.open(f"{BAKE}/{MAN['files'][f]['name']}").convert("RGBA").crop((x, y, x + w, y + h))


GATE = baked("wall-4-168--0.5-74.92.112-crest#0")  # 148 x 171: the west gate as the town draws it
WALL = baked("wall-4-148--0.5-#0")
RING = [baked("ring-front-f0#0"), baked("ring-front-b0#0")]

# ---- the dress (in the art's own pixels) ----
AX, FOOT = 74, 168  # the arch's middle; the wall's foot row
SPRING = FOOT - (112 - 46)  # the arch's spring line (its opening: 92 wide, 112 high)
CREST = (74, 32.5)
BULBS = ["#ff4d4d", "#ffd23a", "#4bd86a", "#4aa8ff"]


def noise(x, y):
    return ((x * 73856093) ^ (y * 19349663)) % 97 / 97


def snow_caps(im, depth=2):
    """Snow on the tops of things: the first solid pixels of every column."""
    px = im.load()
    for x in range(im.width):
        for y in range(im.height - 4):
            if px[x, y][3] > 0:
                for k in range(depth + (1 if noise(x // 3, 7) > 0.6 else 0)):
                    px[x, y + k] = (255, 255, 255, 255) if k < depth - 1 or depth == 1 else (220, 232, 245, 255)
                break
    return im


def through_arch(im):
    """What you see through the open arch: a snowy path between pines."""
    px = im.load()
    horizon = 132
    for y in range(50, FOOT):
        for x in range(26, 123):
            if px[x, y][3] != 0:
                continue
            if y < horizon:
                t = (y - 56) / (horizon - 56)
                c = (int(150 + 85 * t), int(200 + 45 * t), 255)
            else:
                t = (y - horizon) / (FOOT - horizon)
                half = 5 + 26 * t
                c = (208, 224, 243) if abs(x - AX) < half else (244, 248, 253)
            px[x, y] = c + (255,)
    d = ImageDraw.Draw(im)
    for cx, base, h in ((54, 135, 26), (95, 134, 24), (41, 142, 46), (108, 140, 50), (31, 154, 64), (117, 152, 66)):
        tiers = max(3, h // 12)
        th = h / tiers
        for t in range(tiers):  # a pine: tiers of boughs, each wider than the one over it, snow on each one's lit shoulder
            top = base - h + t * th * 0.82
            half0, half1 = 1 + t * h * 0.055, 3 + (t + 1) * h * 0.085
            rows = int(th * 1.25)
            for k in range(rows):
                half = int(half0 + (half1 - half0) * k / rows)
                yy = int(top + k)
                for xx in range(cx - half, cx + half + 1):
                    if 0 <= xx < im.width and 56 <= yy < FOOT and inside_arch(xx, yy):
                        snowy = k < 2 + t // 2 and xx <= cx + half // 3 or (xx - cx == -half and k < rows - 1)
                        px[xx, yy] = (240, 246, 252, 255) if snowy else ((30, 96, 56, 255) if xx < cx else (18, 68, 40, 255))
        for yy in range(base, min(FOOT, base + 3)):
            for xx in (cx - 1, cx):
                if inside_arch(xx, yy):
                    px[xx, yy] = (92, 62, 40, 255)
    # a warm light far down the path
    for r, a in ((9, 60), (6, 110), (3, 200)):
        d.ellipse([AX - r, horizon - 6 - r, AX + r, horizon - 6 + r], fill=(255, 226, 150, a))
    return im


def inside_arch(x, y):
    dx = x + 0.5 - AX
    if abs(dx) >= 46:
        return False
    return y >= SPRING or math.hypot(dx, y + 0.5 - SPRING) < 46


def wreath(im):
    px = im.load()
    cx, cy = CREST
    for y in range(int(cy) - 15, int(cy) + 17):
        for x in range(int(cx) - 15, int(cx) + 16):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            if d <= 13.2:  # the roundel's place: stone again
                px[x, y] = rgba("#a59d8e" if noise(x // 6, y // 4) > 0.35 else "#b9b1a1")
            if 6.3 < d <= 14.2:
                edge = d > 13.2 or d < 7.3
                n = noise(x, y)
                px[x, y] = rgba("#14491f" if edge else "#1f6b2e" if n < 0.4 else "#2f8f3e" if n < 0.8 else "#58c066")
    for i in range(7):  # berries, none where the bow hangs
        a = -math.pi / 2 + (i + 0.5) * 2 * math.pi / 8 + 0.4
        if 1.0 < a < 2.1:
            continue
        bx, by = int(cx + math.cos(a) * 10.3), int(cy + math.sin(a) * 10.3)
        for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)):
            px[bx + dx, by + dy] = rgba("#d6453f")
        px[bx, by] = rgba("#ff9c93")
    d = ImageDraw.Draw(im)  # the bow, at its foot
    bx, by = int(cx), int(cy) + 11
    d.polygon([(bx, by), (bx - 7, by - 4), (bx - 7, by + 4)], fill=rgba("#d6453f"))
    d.polygon([(bx, by), (bx + 7, by - 4), (bx + 7, by + 4)], fill=rgba("#b7302b"))
    d.polygon([(bx - 1, by + 1), (bx - 5, by + 9), (bx - 2, by + 9)], fill=rgba("#d6453f"))
    d.polygon([(bx + 1, by + 1), (bx + 5, by + 9), (bx + 2, by + 9)], fill=rgba("#b7302b"))
    d.rectangle([bx - 1, by - 1, bx + 1, by + 1], fill=rgba("#ff7a70"))


def candy_pilasters(im):
    px = im.load()
    for x0, lean in ((13, 1), (127, -1)):
        for y in range(15, FOOT - 6):
            for i in range(8):
                red = ((y + lean * i) // 5) % 2 == 0
                shade = 1.0 if i < 2 else 0.92 if i < 6 else 0.8
                base = (214, 69, 63) if red else (250, 246, 238)
                px[x0 + i, y] = tuple(int(v * shade) for v in base) + (255,)
        for i in range(8):  # a green band with a berry under the entablature
            for y in range(20, 24):
                px[x0 + i, y] = rgba("#1f6b2e" if (i + y) % 3 else "#2f8f3e")
        px[x0 + 3, 21] = px[x0 + 4, 21] = rgba("#ff5a50")


def lights(im, frame):
    """A string of bulbs round the arch and down its jambs; every other bulb is lit, turn about."""
    pts = []
    y = FOOT - 9
    while y > SPRING:
        pts.append((AX - 49, y))
        y -= 8
    n = 19
    for i in range(n + 1):
        a = math.pi - i * math.pi / n
        pts.append((AX + math.cos(a) * 49, SPRING - math.sin(a) * 49))
    y = SPRING + 8
    while y < FOOT - 4:
        pts.append((AX + 49, y))
        y += 8
    d = ImageDraw.Draw(im)
    d.line([(round(x), round(y)) for x, y in pts], fill=rgba("#1c3b24"), width=1)
    glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for i, (x, y) in enumerate(pts):
        x, y = round(x), round(y)
        col = rgba(BULBS[i % 4])
        lit = (i + frame) % 2 == 0
        if lit:
            gd.ellipse([x - 4, y - 4, x + 5, y + 5], fill=col[:3] + (70,))
            gd.ellipse([x - 2, y - 2, x + 3, y + 3], fill=col[:3] + (120,))
    im.alpha_composite(glow)
    px = im.load()
    for i, (x, y) in enumerate(pts):
        x, y = round(x), round(y)
        col = rgba(BULBS[i % 4])
        lit = (i + frame) % 2 == 0
        c = col if lit else tuple(int(v * 0.45) for v in col[:3]) + (255,)
        for dx in range(-1, 2):
            for dy in range(-1, 2):
                px[x + dx, y + dy] = c if abs(dx) + abs(dy) < 2 else tuple(int(v * 0.7) for v in c[:3]) + (255,)
        if lit:
            px[x, y] = (255, 255, 255, 255)


def dressed(frame=0):
    im = GATE.copy()
    through_arch(im)
    candy_pilasters(im)
    wreath(im)
    lights(im, frame)
    return snow_caps(im)


# ---- the minimap, as town/minimap.ts draws it from the plan ----
GROUND = {"#": "#5c6370", "=": "#cfc8ba", ",": "#8fc46c", "g": "#6b9f52", "L": "#d9c7a6", "A": "#c9b48a", "W": "#4a3f36"}
MAP_TOP = 44


def minimap(width, S, mark=True, you=(14.5, 40.5)):
    s = width * S / 54
    H = round(s * (MAP_TOP + 1))
    im = Image.new("RGBA", (width * S, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for r in range(MAP_TOP):
        y = s + (MAP_TOP - 1 - r) * s
        for c in range(54):
            d.rectangle([c * s, y, (c + 1) * s, y + s], fill=rgba(GROUND.get(PLAN["ground"][r][c], GROUND["g"])))
    for l in PLAN["lots"]:
        if l["kind"] == "home":
            across = l["facing"] in "SN"
            w, h = ((l["w"], l["d"]) if across else (l["d"], l["w"]))
            x, y = l["c0"] * s, s + (MAP_TOP - l["r0"]) * s - h * s
            d.rounded_rectangle([x + 0.2 * s, y + 0.2 * s, x + w * s - 0.2 * s, y + h * s - 0.2 * s], radius=0.6 * s, fill=rgba("#e59a52"), outline=rgba("#8a4f1c"))
    for l in PLAN["lots"]:
        if l["kind"] == "wall":
            y = max(s + s * 0.25, s + (MAP_TOP - l["r0"]) * s)
            d.line([l["c0"] * s, y, (l["c0"] + l["w"]) * s, y], fill=rgba("#4a3f36"), width=max(1, round(s * 0.5)))
    col = PLAN["coliseum"]
    d.rectangle([col["c0"] * s, 0, (col["c0"] + col["size"]) * s, s], fill=rgba("#b8935a"), outline=rgba("#6f5530"))
    if mark:  # the dungeon's mark at the west gate: a small wreath
        cx, cy, r = 15 * s, s * 1.6, 2.6 * s
        d.ellipse([cx - r - S, cy - r - S, cx + r + S, cy + r + S], fill=(255, 255, 255, 255))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=rgba("#1f6b2e"))
        d.ellipse([cx - r * 0.45, cy - r * 0.45, cx + r * 0.45, cy + r * 0.45], fill=(255, 255, 255, 255))
        d.ellipse([cx - r * 0.3, cy + r * 0.55, cx + r * 0.3, cy + r * 1.15], fill=rgba("#d6453f"))
    x, y = (you[0] + 0.5) * s, s + (MAP_TOP - 0.5 - you[1]) * s
    d.ellipse([x - 2.6 * S, y - 2.6 * S, x + 2.6 * S, y + 2.6 * S], fill=rgba("#e5484d"), outline=(255, 255, 255, 255), width=S)
    d.polygon([(x, y - 5.5 * S), (x - 2.2 * S, y - 3 * S), (x + 2.2 * S, y - 3 * S)], fill=rgba("#e5484d"))
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.width - 1, im.height - 1], radius=6 * S, fill=225)
    im.putalpha(mask)
    ImageDraw.Draw(im).rounded_rectangle([0, 0, im.width - 1, im.height - 1], radius=6 * S, outline=rgba("#6e747d"), width=S)
    return im


# ---- the town's box ----
def town(ui, x0, y0, w, h, a, ground_y, frame=0, seed=7):
    """The view north up the lane at the gate: `a` CSS px to an art pixel, the walls' feet at `ground_y`."""
    S = ui.S
    W, H = w * S, h * S
    box = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    d = ImageDraw.Draw(box)
    gy = (ground_y - y0) * S
    for y in range(gy):  # the sky
        t = y / gy
        d.line([0, y, W, y], fill=(int(108 + 69 * t), int(180 + 35 * t), int(246 + 3 * t), 255))
    cx = W // 2
    k = round(a * S)
    # the beam standing behind the wall, and a soft light round the gate
    beam = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    bd = ImageDraw.Draw(beam)
    bd.polygon([(cx - 30 * k // 3, gy - 150 * k // 3), (cx + 30 * k // 3, gy - 150 * k // 3), (cx + 95 * k // 3, -40), (cx - 95 * k // 3, -40)], fill=(255, 246, 205, 150))
    bd.ellipse([cx - 80 * k, gy - 190 * k, cx + 80 * k, gy - 20 * k], fill=(255, 240, 190, 90))
    box.alpha_composite(beam.filter(ImageFilter.GaussianBlur(9 * S)))
    # the ground under snow: paving in perspective
    hy = gy - 60 * S
    K = 360 * S * (a / 1.5)
    f = 37 * a * S * (K / (gy - hy)) / 1.0
    d.rectangle([0, gy, W, H], fill=rgba("#eef2f6"))
    for y in range(gy, H):
        t = (y - gy) / max(1, H - gy)
        d.line([0, y, W, y], fill=(int(226 + 14 * t), int(232 + 12 * t), int(240 + 8 * t), 255))
    z0 = K / (gy - hy)
    z1 = K / (H - hy)
    for X in range(-30, 31):
        d.line([cx + X * f / z0, gy, cx + X * f / z1, H], fill=rgba("#cfd8e2"), width=S)
    z = math.floor(z0)
    while z > z1:
        y = hy + K / z
        d.line([0, y, W, y], fill=rgba("#cfd8e2"), width=S)
        z -= 1
    d.line([0, gy, W, gy], fill=rgba("#b9c3cf"), width=S)

    def stand(im, left):
        big = im.resize((im.width * k, im.height * k), Image.NEAREST)
        box.alpha_composite(big, (int(left), gy - (im.height - 3) * k)) if left > -big.width and left < W else None
        return big.width

    gate = dressed(frame)
    gw = gate.width * k
    left = cx - gw // 2
    # the back wall to the west, the Colosseum's ring to the east (a stand-in for what stands either side)
    x = left
    while x > 0:
        x -= WALL.width * k
        stand(snow_caps(WALL.copy()), x)
    x = left + gw
    i = 0
    while x < W:
        x += stand(RING[i % 2], x)
        i += 1
    stand(gate, left)
    # the snowfall
    rnd = random.Random(seed)
    fl = ImageDraw.Draw(box)
    for _ in range(int(w * h / 5200)):
        fx, fy, r = rnd.randrange(W), rnd.randrange(H), rnd.choice([1, 1, 2, 2, 3]) * S // 2 + 1
        fl.rectangle([fx, fy, fx + r, fy + r], fill=(255, 255, 255, rnd.choice([150, 190, 230])))
    ui.im.paste(box.convert("RGB"), (x0 * S, y0 * S))
    return left / S + x0, gw / S


def card(ui, cx, y, days="42 days left"):
    """The town's card (the shop's "Go in" card), with the time left on a line of its own."""
    w, h = 186, 112
    x = cx - w / 2
    ui.glow(x, y + 4, w, h, (0, 0, 0, 90), spread=5, r=16)
    ui.rect(x, y, w, h, "#20212a", r=15, outline="#c9a66b", width=1.5)
    ui.d.polygon([(ui.p(cx - 8), ui.p(y + h - 1)), (ui.p(cx), ui.p(y + h + 8)), (ui.p(cx + 8), ui.p(y + h - 1))], fill=rgba("#20212a"))
    ui.text(cx, y + 22, "Holiday Dungeon", "black", 15.5, "#ffffff", anchor="mm")
    tw = ui.width(days, "semi", 12.5)
    ix = cx - (tw + 18) / 2
    cy = y + 44
    ui.d.ellipse([ui.p(ix), ui.p(cy - 6.5), ui.p(ix + 13), ui.p(cy + 6.5)], outline=rgba("#ffe08a"), width=ui.p(1.6))
    ui.d.line([ui.p(ix + 6.5), ui.p(cy - 3.5), ui.p(ix + 6.5), ui.p(cy), ui.p(ix + 9.5), ui.p(cy + 1.5)], fill=rgba("#ffe08a"), width=ui.p(1.5))
    ui.text(ix + 18, cy, days, "semi", 12.5, "#ffe08a", anchor="lm")
    ui.gradient(x + 14, y + 60, w - 28, 40, "#f8c968", "#f8c968", r=10)
    ui.over(x + 14, y + 60, w - 28, 20, (255, 255, 255, 40), r=10)
    ui.text(cx, y + 80, "Go in", "bold", 14, "#20212a", anchor="mm")
    return h


def pawn(ui, cx, foot_y, size):
    ui.d.ellipse([ui.p(cx - size * 0.34), ui.p(foot_y - size * 0.07), ui.p(cx + size * 0.34), ui.p(foot_y + size * 0.06)], fill=(120, 132, 150, 255))
    ui.piece("wp", cx - size / 2, foot_y - size * 0.89, size)
    lw = ui.width("Player", "bold", 11) + 16
    ui.rect(cx - lw / 2, foot_y - size * 0.89 - 14, lw, 18, "#fbd56c", r=9)
    ui.text(cx, foot_y - size * 0.89 - 5, "Player", "bold", 11, "#20212a", anchor="mm")


def controls(ui, right, bottom):
    for dx, dy, way in ((-66, -100, (0, -1)), (-96, -70, (-1, 0)), (-66, -70, (0, 1)), (-36, -70, (1, 0))):
        ui.rect(right + dx, bottom + dy, 26, 26, "#efe4cf", r=6, outline="#9a9186", width=1)
        mx, my = right + dx + 13, bottom + dy + 13
        ax, ay = way
        tip = (mx + ax * 3.5, my + ay * 3.5)
        ui.d.line([ui.p(tip[0] - ax * 5 - ay * 4.5), ui.p(tip[1] - ay * 5 - ax * 4.5), ui.p(tip[0]), ui.p(tip[1]),
                   ui.p(tip[0] - ax * 5 + ay * 4.5), ui.p(tip[1] - ay * 5 + ax * 4.5)], fill=rgba("#20212a"), width=ui.p(1.8), joint="curve")
    ui.rect(right - 96, bottom - 36, 56, 26, "#ffffff", r=13)
    ui.rect(right - 68, bottom - 36, 28, 26, "#20212a", r=13)
    ui.text(right - 82, bottom - 24, "\u2013", "bold", 14, "#20212a", anchor="mm")
    ui.text(right - 54, bottom - 24, "+", "bold", 14, "#ffffff", anchor="mm")
    ui.d.ellipse([ui.p(right - 34), ui.p(bottom - 36), ui.p(right - 8), ui.p(bottom - 10)], fill=(255, 255, 255, 255))
    ui.d.ellipse([ui.p(right - 26), ui.p(bottom - 28), ui.p(right - 16), ui.p(bottom - 18)], outline=rgba("#20212a"), width=ui.p(1.5))


def phone():
    ui = UI(390, 844)
    real = Image.open(f"{REAL}/1-street-phone.png").convert("RGBA")  # 780 x 1688: the real town at 2x
    town(ui, 0, 52, 390, 792, 1.5, 560)
    ui.im.paste(real.crop((0, 0, 780, 104)), (0, 0))
    card(ui, 195, 150)
    mm = minimap(103, ui.S)
    ui.im.alpha_composite(mm, (ui.p(279), ui.p(60)))
    pawn(ui, 195, 716, 92)
    controls(ui, 384, 838)
    return ui


def computer():
    ui = UI(1280, 800)
    real = Image.open(f"{REAL}/1-street-computer.png").convert("RGBA")  # 2560 x 1600: the real town at 2x
    ui.im.paste(real, (0, 0))
    town(ui, 232, 0, 768, 800, 2, 540, seed=11)
    card(ui, 616, 42)
    mm = minimap(103, ui.S)
    ui.im.alpha_composite(mm, (ui.p(889), ui.p(8)))
    pawn(ui, 616, 706, 104)
    controls(ui, 992, 792)
    return ui


def art_sheet():
    """The gate's own art, 4 screen pixels to one: today, and dressed in each of its two blink frames."""
    k, pad, cap = 4, 28, 40
    pics = [(snow_caps(GATE.copy()), "Today (with the season's snow)"), (dressed(0), "Dressed, lights frame 1"), (dressed(1), "Dressed, lights frame 2")]
    W = sum(p.width * k for p, _ in pics) + pad * (len(pics) + 1)
    H = GATE.height * k + pad * 2 + cap
    im = Image.new("RGBA", (W, H), rgba("#8fc3f5"))
    d = ImageDraw.Draw(im)
    from PIL import ImageFont
    font = ImageFont.truetype(INTER % "SemiBold", 22)
    x = pad
    for p, words in pics:
        im.alpha_composite(p.resize((p.width * k, p.height * k), Image.NEAREST), (x, pad + cap))
        d.text((x, pad - 4), words, font=font, fill=(20, 30, 50, 255))
        x += p.width * k + pad

    class Panel:
        S = 2

    Panel.im = im
    return Panel


sheet(
    [art_sheet()],
    ["The gate's art, 4 screen pixels to one: a wreath where the crown was, candy cane pilasters, a string of lights, a snowy path through the arch"],
    "The west gate, dressed (the way into the Holiday Dungeon)",
    ["The stone is the town's own gate picture. The lights blink by swapping the two baked frames, so they cost the town no frames."],
    f"{OUT}/6-gate-art.png",
)
sheet(
    [phone(), computer()],
    ["On a phone, 390 x 844", "On a computer, 1280 x 800"],
    "The gate in town, with its card",
    ["You stand at its foot and its card opens. New here: the dress, the beam of light behind the wall, the card, and the wreath mark on the small map.",
     "The bar, the side menu and the right column are a real screenshot of the town. The town's box is drawn, and the wall and the Colosseum either side are placed by eye."],
    f"{OUT}/7-gate-in-town.png",
)
print("ok")
