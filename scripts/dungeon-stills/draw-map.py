"""Draws the holiday dungeon's map from above for Eric's stills: `python3 scripts/dungeon-stills/draw-map.py <frames dir> <out.png>`.

A drawn plan from map.json (not the game's 3D view): the winding path, where the eight matches, the puzzle and Santa stand.
`<frames dir>` holds the minions' frames from render.ts. Python with Pillow only.
"""
import json, os, random, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
FRAMES, OUT = sys.argv[1], sys.argv[2]
M = json.load(open(os.path.join(HERE, "map.json")))
N, T = M["size"], 20
LEG = 450
img = Image.new("RGBA", (N * T + LEG, N * T), "#16332a")
d = ImageDraw.Draw(img)
rnd = random.Random(1217)
font = lambda s, bold=True: ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf", s)

# Which tiles are path.
path = set()
pts = M["path"]
for (c0, r0), (c1, r1) in zip(pts, pts[1:]):
    n = max(abs(c1 - c0), abs(r1 - r0))
    for i in range(n + 1):
        c, r = c0 + (c1 - c0) * i // n, r0 + (r1 - r0) * i // n
        path |= {(c, r), (c + 1, r), (c, r + 1), (c + 1, r + 1)}
for cl in M["clearings"]:
    path |= {(cl["at"][0] + x, cl["at"][1] + y) for x in range(cl["w"]) for y in range(cl["h"])}
sc, sr = M["start"]
path |= {(sc, sr + 1), (sc + 1, sr + 1), (sc, sr + 2), (sc + 1, sr + 2)}
house = M["house"]
taken = {(house["at"][0] + x, house["at"][1] + y) for x in range(house["w"]) for y in range(house["h"])}
wall = M["puzzle"]["wall"]
edge = {(c + dx, r + dy) for (c, r) in path for dx in (-1, 0, 1) for dy in (-1, 0, 1)} - path

# The ground: forest floor under the trees, packed snow on the path.
for r in range(N):
    for c in range(N):
        x, y = c * T, r * T
        if (c, r) in path:
            d.rectangle([x, y, x + T - 1, y + T - 1], fill="#f4f8fc")
            for _ in range(3):
                px, py = x + rnd.randrange(T), y + rnd.randrange(T)
                d.point((px, py), fill="#d5e1ee")
        else:
            d.rectangle([x, y, x + T - 1, y + T - 1], fill="#dbe6f1" if (c, r) in edge else "#c9d8e8")
# A soft blue rim where the path meets the banks.
for (c, r) in path:
    x, y = c * T, r * T
    if (c, r - 1) not in path: d.line([x, y, x + T - 1, y], fill="#b9cbe0", width=2)
    if (c - 1, r) not in path: d.line([x, y, x, y + T - 1], fill="#b9cbe0", width=2)
    if (c + 1, r) not in path: d.line([x + T - 1, y, x + T - 1, y + T - 1], fill="#cfdcea", width=1)

def pine(cx, by, s=1.0):
    """A snowy pine, its foot at (cx, by)."""
    w, h = int(22 * s), int(30 * s)
    d.rectangle([cx - 2, by - 5, cx + 1, by], fill="#5a3a22")
    for i, (ty, tw) in enumerate([(0.0, 0.5), (0.3, 0.75), (0.58, 1.0)]):
        top = by - h + int(h * ty)
        bot = top + int(h * 0.42)
        half = int(w * tw / 2)
        d.polygon([(cx, top), (cx - half, bot), (cx + half, bot)], fill="#1e5a3e", outline="#12382a")
        d.polygon([(cx, top), (cx - half // 2, top + (bot - top) // 2), (cx + half // 3, top + (bot - top) // 2)], fill="#eef4fb")
        d.line([(cx - half + 2, bot - 1), (cx - 2, bot - 1)], fill="#2f7a54")

def snowbank(cx, by):
    d.ellipse([cx - 9, by - 9, cx + 9, by + 3], fill="#ffffff", outline="#a9bcd8")
    d.arc([cx - 6, by - 6, cx + 4, by + 2], 200, 320, fill="#cfdcee")

def present(cx, by):
    body, rib = rnd.choice([("#d6323c", "#f2c75a"), ("#2f8f4e", "#fff6e6"), ("#3a6fd0", "#f2c75a"), ("#f2c75a", "#d6323c")])
    d.rectangle([cx - 6, by - 10, cx + 5, by], fill=body, outline="#27324a")
    d.rectangle([cx - 1, by - 10, cx, by], fill=rib)
    d.rectangle([cx - 6, by - 6, cx + 5, by - 5], fill=rib)
    d.ellipse([cx - 4, by - 14, cx - 1, by - 10], outline=rib, width=2)
    d.ellipse([cx, by - 14, cx + 3, by - 10], outline=rib, width=2)

def cane(cx, by):
    for i in range(14):
        d.rectangle([cx - 1, by - i - 1, cx, by - i], fill="#d6323c" if (i // 2) % 2 else "#fff6e6")
    d.arc([cx - 1, by - 20, cx + 7, by - 11], 180, 360, fill="#d6323c", width=2)
    d.point((cx + 3, by - 20), fill="#fff6e6")
    d.line([(cx - 2, by - 14), (cx - 2, by)], fill="#27324a")

# Trees and the things that line the path, back to front.
for r in range(N):
    for c in range(N):
        if (c, r) in path or (c, r) in taken: continue
        cx, by = c * T + T // 2 + rnd.randrange(-2, 3), r * T + T - 2
        if (c, r) in edge:
            roll = rnd.random()
            if roll < 0.22: snowbank(cx, by)
            elif roll < 0.36: present(cx, by)
            elif roll < 0.48: cane(cx, by)
            else: pine(cx, by, 0.9)
        elif rnd.random() < 0.9:
            pine(cx, by, rnd.choice([1.0, 1.1, 1.2]))

def paste(im, cx, by, flip=False):
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    img.alpha_composite(im, (int(cx - im.width / 2), int(by - im.height)))

def sprite(name):
    return Image.open(os.path.join(FRAMES, f"minion-{name}-idle-0.png")).convert("RGBA")

def badge(cx, cy, text, fill="#d6323c"):
    d.ellipse([cx - 11, cy - 11, cx + 11, cy + 11], fill=fill, outline="#ffffff", width=2)
    f = font(13)
    w = d.textlength(text, font=f)
    d.text((cx - w / 2, cy - 8), text, font=f, fill="#ffffff")

# The gingerbread house (a small drawn stand-in for the town's own).
hx, hy = house["at"][0] * T, house["at"][1] * T
d.rectangle([hx + 6, hy + 22, hx + 54, hy + 58], fill="#b5702f", outline="#3a1d10", width=2)
d.polygon([(hx + 30, hy - 2), (hx, hy + 26), (hx + 60, hy + 26)], fill="#fff6e6", outline="#3a1d10")
for i in range(6): d.ellipse([hx + 2 + i * 10, hy + 22, hx + 10 + i * 10, hy + 30], fill="#fff6e6", outline="#e6d2b8")
d.rectangle([hx + 24, hy + 38, hx + 36, hy + 58], fill="#7a4219", outline="#3a1d10")
for x, col in [(12, "#d6323c"), (46, "#2f8f4e")]: d.ellipse([hx + x, hy + 34, hx + x + 6, hy + 40], fill=col)

# The puzzle table and the snow wall.
tx, ty = M["puzzle"]["table"][0] * T, M["puzzle"]["table"][1] * T
d.rectangle([tx + 1, ty + 3, tx + 18, ty + 16], fill="#8a5a34", outline="#3a2616", width=2)
for i in range(4):
    for j in range(3):
        if (i + j) % 2 == 0: d.rectangle([tx + 4 + i * 3, ty + 5 + j * 3, tx + 6 + i * 3, ty + 7 + j * 3], fill="#fff6e6")
wx, wy = wall["at"][0] * T, wall["at"][1] * T
d.rounded_rectangle([wx - 6, wy - 12, wx + wall["w"] * T + 5, wy + T + 2], radius=10, fill="#ffffff", outline="#8ea6c8", width=2)
for i in range(5): d.arc([wx - 2 + i * 9, wy - 6, wx + 10 + i * 9, wy + 10], 200, 340, fill="#cfdcee", width=2)

# Santa's clearing: two giant trees whose tops run off the map, and where he lands.
for gc, gr in M["giantTrees"]:
    cx, by = gc * T + T, (gr + 4) * T
    d.rectangle([cx - 9, by - 18, cx + 9, by], fill="#5a3a22", outline="#2a1a0e")
    for i, half in enumerate([40, 54, 68]):
        top, bot = by - 170 + i * 50, by - 170 + i * 50 + 72
        d.polygon([(cx, top), (cx - half, bot), (cx + half, bot)], fill="#17503a", outline="#0c2a20")
        d.line([(cx - half + 6, bot - 2), (cx + half - 16, bot - 2)], fill="#eef4fb", width=3)
    for x, y, col in [(-18, -30, "#d6323c"), (14, -44, "#f2c75a"), (-6, -66, "#3a6fd0"), (24, -18, "#d6323c"), (-30, -12, "#f2c75a")]:
        d.ellipse([cx + x - 3, by + y - 3, cx + x + 3, by + y + 3], fill=col, outline="#0c2a20")

# The start.
x0, y0 = sc * T, (sr + 2) * T
d.rectangle([x0 - 4, y0 + 8, x0 + 2 * T + 3, y0 + T - 1], fill="#8a5a34", outline="#3a2616")
d.polygon([(x0 + T - 7, y0 - 2), (x0 + T + 7, y0 - 2), (x0 + T, y0 - 16)], fill="#2f8f4e", outline="#12382a")

# Each match: what the minions see (the path's width, `sight` tiles long), the minions, and a number.
DIR = {"south": (0, 1), "east": (1, 0), "west": (-1, 0), "north": (0, -1)}
overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
od = ImageDraw.Draw(overlay)
for e in M["encounters"]:
    if e["who"][0] in ("ginger", "santa"): continue
    dx, dy = DIR[e["facing"]]
    for c, r in e["at"]:
        for i in range(1, M["sight"] + 1):
            for wdt in (-1, 0, 1):
                t = (c + dx * i + (wdt if dx == 0 else 0), r + dy * i + (wdt if dy == 0 else 0))
                if t in path: od.rectangle([t[0] * T + 1, t[1] * T + 1, t[0] * T + T - 2, t[1] * T + T - 2], fill=(242, 199, 90, 70))
img.alpha_composite(overlay)
d = ImageDraw.Draw(img)
for e in M["encounters"]:
    for who, (c, r) in zip(e["who"], e["at"]):
        cx, by = c * T + T // 2, r * T + T + 2
        if who == "ginger":
            g = Image.open(os.path.join(ROOT, "packages/app/src/town/sidekicks/ginger.png")).convert("RGBA").crop((0, 0, 56, 52))
            paste(g, cx, by + 4)
        elif who == "santa":
            d.ellipse([cx - 26, by - 6, cx + 46, by + 22], fill="#9fb3cc")
            f = font(26)
            d.text((cx + 3, by - 30), "?", font=f, fill="#d6323c", stroke_width=3, stroke_fill="#ffffff")
        else:
            paste(sprite(who), cx, by + 3, flip=e["facing"] == "west")
    c, r = e["at"][0]
    off = {"south": (-22, -8), "east": (-22, 0), "west": (30, -10)}[e["facing"]]
    if e["who"][0] == "santa": off = (-44, 6)
    if e["who"][0] == "ginger": off = (4, -52)
    badge(c * T + T // 2 + off[0], r * T + T // 2 + off[1], str(e["round"]))
badge(tx + 34, ty + 10, "P", "#3a6fd0")
badge(x0 + T, y0 - 30, "S", "#2f8f4e")

# The key.
kx = N * T
d.rectangle([kx, 0, kx + LEG, N * T], fill="#14212e")
d.text((kx + 20, 22), "Holiday dungeon", font=font(26), fill="#ffffff")
d.text((kx + 20, 56), "The map from above (draft)", font=font(16, False), fill="#b9cbe0")
NAMES = {"gingerbread-man": "Gingerbread man", "little-snowman": "Little snowman", "little-reindeer": "Little reindeer", "ginger": "Ginger", "santa": "Santa"}
y = 104
def row(mark, color, title, sub):
    global y
    badge(kx + 34, y + 12, mark, color)
    d.text((kx + 58, y), title, font=font(16), fill="#ffffff")
    d.text((kx + 58, y + 22), sub, font=font(13, False), fill="#b9cbe0")
    y += 58
row("S", "#2f8f4e", "You start here", "The way back to town is behind you.")
for e in M["encounters"]:
    who = " and ".join(NAMES[w] if i == 0 else NAMES[w].lower() for i, w in enumerate(e["who"]))
    two = len(e["who"]) == 2
    sub = f"Two boards at once, Maia {e['maia'][0]} each." if two else f"One board, Maia {e['maia'][0]}."
    if e["who"][0] == "ginger": sub = "The halfway boss, with his powers, Maia 1000."
    if e["who"][0] == "santa": sub = "The end boss, Maia 1800. He drops from the trees."
    row(str(e["round"]), "#d6323c", who, sub)
    if e["round"] == 4: row("P", "#3a6fd0", "The snow wall and its puzzle", "Solve the puzzle and the wall falls.")
y += 6
d.rectangle([kx + 24, y + 4, kx + 44, y + 20], fill=(242, 199, 90, 255), outline="#ffffff")
d.text((kx + 58, y + 2), "What a minion sees (4 tiles)", font=font(14), fill="#ffffff")
y += 40
for line in ["The grid is the town's: 54 by 54 tiles.", "The path is two tiles wide.", "No stretch is longer than 8 tiles.", "This is a drawn plan. The game will show", "it in the town's 3D view."]:
    d.text((kx + 24, y), line, font=font(13, False), fill="#b9cbe0")
    y += 20
img.convert("RGB").save(OUT)
print(OUT, img.size)
