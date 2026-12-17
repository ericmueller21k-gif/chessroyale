"""Draws the three minions' sheet for Eric's stills: `python3 scripts/dungeon-stills/draw-minions.py <frames dir> <out.png>`.

The minions as drawn (render.ts), big, then spotting you with the dungeon's "!", then beside Ginger's own small figure and his
shop elf at one scale. Python with Pillow only.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
FRAMES, OUT = sys.argv[1], sys.argv[2]
font = lambda s, bold=True: ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf", s)
W, H = 1280, 980
img = Image.new("RGBA", (W, H), "#14212e")
d = ImageDraw.Draw(img)

def fr(name, anim, i):
    return Image.open(os.path.join(FRAMES, f"minion-{name}-{anim}-{i}.png")).convert("RGBA")

def big(im, s):
    return im.resize((im.width * s, im.height * s), Image.NEAREST)

def ground(x0, y0, x1, y1):
    d.rounded_rectangle([x0, y0, x1, y1], radius=14, fill="#dbe6f1")
    d.rounded_rectangle([x0, y1 - 46, x1, y1], radius=14, fill="#f4f8fc")
    d.rectangle([x0, y1 - 46, x1, y1 - 30], fill="#f4f8fc")

MINIONS = [
    ("gingerbread-man", "The gingerbread man", "You can't catch me. You can try to mate me, though."),
    ("little-snowman", "The little snowman", "I have stood here all day. Play me before I melt."),
    ("little-reindeer", "The little reindeer", "They never let me join their games. Will you play one with me?"),
]
d.text((40, 28), "Holiday dungeon: the three minions (draft)", font=font(28), fill="#ffffff")
d.text((40, 66), "Drawn in the game's own pixel style, at the size of a boss's small figure.", font=font(16, False), fill="#b9cbe0")

# Big, standing.
for i, (name, title, line) in enumerate(MINIONS):
    x0 = 40 + i * 405
    ground(x0, 110, x0 + 385, 470)
    im = big(fr(name, "idle", 0), 7)
    img.alpha_composite(im, (x0 + (385 - im.width) // 2, 440 - im.height + 14))
    w = d.textlength(title, font=font(20))
    d.text((x0 + (385 - w) / 2, 482), title, font=font(20), fill="#ffffff")

# Spotting you: the hop, the dungeon's "!", and a line it might say.
d.text((40, 536), "When one sees you", font=font(20), fill="#ffffff")
for i, (name, title, line) in enumerate(MINIONS):
    x0 = 40 + i * 405
    ground(x0, 572, x0 + 385, 772)
    im = big(fr(name, "spot", 1), 3)
    img.alpha_composite(im, (x0 + 18, 760 - im.height + 2))
    bx, by = x0 + 18 + im.width // 2, 760 - im.height - 16
    d.rounded_rectangle([bx - 13, by - 6, bx + 13, by + 26], radius=6, fill="#ffffff", outline="#27324a", width=2)
    d.text((bx - 5, by - 5), "!", font=font(26), fill="#d6323c")
    # The line, wrapped, in a speech bubble.
    words, lines, cur = line.split(), [], ""
    for wd in words:
        if d.textlength((cur + " " + wd).strip(), font=font(14, False)) > 196:
            lines.append(cur); cur = wd
        else: cur = (cur + " " + wd).strip()
    lines.append(cur)
    tx, ty = x0 + 160, 600
    d.rounded_rectangle([tx - 12, ty - 10, tx + 212, ty + 20 * len(lines) + 8], radius=10, fill="#ffffff", outline="#27324a", width=2)
    d.polygon([(tx - 12, ty + 22), (tx - 26, ty + 34), (tx - 12, ty + 34)], fill="#ffffff", outline="#27324a")
    d.line([(tx - 11, ty + 23), (tx - 11, ty + 33)], fill="#ffffff", width=3)
    for j, ln in enumerate(lines): d.text((tx, ty + j * 20), ln, font=font(14, False), fill="#14212e")

# One scale: Ginger's small figure and his shop elf (both already in the game) with the three.
d.text((40, 798), "Beside Ginger's small figure and his shop elf, at one scale", font=font(16), fill="#ffffff")
side = os.path.join(ROOT, "packages/app/src/town/sidekicks")
row = [Image.open(os.path.join(side, "ginger.png")).convert("RGBA").crop((0, 0, 56, 52)), Image.open(os.path.join(side, "elf.png")).convert("RGBA").crop((0, 0, 36, 44))]
row += [fr(n, "idle", 0) for n, _, _ in MINIONS]
d.rounded_rectangle([40, 828, 700, 956], radius=10, fill="#f4f8fc")
x = 64
for im in row:
    # Stand them on one line: every figure's feet are 3 px above its frame's bottom.
    im = big(im, 2)
    img.alpha_composite(im, (x, 948 - im.height))
    x += im.width + 36
d.text((730, 850), "Each has a standing loop (a breath, a blink) and a hop for when it sees you.", font=font(13, False), fill="#b9cbe0")
d.text((730, 872), "The walk, the wave and the lines come with the encounters' PR.", font=font(13, False), fill="#b9cbe0")
d.text((730, 894), "The lines above are first drafts.", font=font(13, False), fill="#b9cbe0")
img.convert("RGB").save(OUT)
print(OUT, img.size)
