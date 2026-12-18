"""Shared drawing for the to-scale stills (the two-board screen, the dressed gate): a canvas in CSS pixels drawn at 2x,
the game's fonts and pieces, a chessboard, and the boss battle's fixed parts (the top line, the pill under the board,
the God King's corner), each placed where the real boss battle has it (measured off its key-size sheet).

Needs: the game's fonts as .ttf in FONTS (fontTools turns packages/app/public/fonts/*.woff2 into them), the pieces from
`node scripts/dungeon-stills/pieces.mjs`, and the sprite frames from `scripts/dungeon-stills/render.ts`.
"""
import os
import subprocess
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get("STILL_FONTS", "/tmp/stills/fonts")
PIECES = os.environ.get("STILL_PIECES", "/tmp/stills/pc")
INTER = "/usr/share/fonts/opentype/inter/Inter-%s.otf"

BG = "#f3f1ec"
TEXT = "#1d1f24"
MUTED = "#6a6f7a"
SQ_LIGHT = "#f0d9b5"
SQ_DARK = "#c0ad90"
SQ_LAST = (155, 199, 0, 105)
GREEN = "#1fa03a"
INK = {"k": "#23252b", "g": "#f2b632", "G": "#b7801a", "r": "#d6453f", "t": "#1fa39a"}
CROWN = [
    "............", ".k...kk...k.", "kgk.kggk.kgk", "kgkkkggkkkgk", "kggkggggkggk", "kggggggggggk",
    "kgrggttggrgk", "kggggggggggk", "kGGGGGGGGGGk", ".kkkkkkkkkk.", "............", "............",
]
START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR"


def rgba(c, a=255):
    if isinstance(c, tuple):
        return c if len(c) == 4 else c + (a,)
    c = c.lstrip("#")
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)


class UI:
    """A screen of w x h CSS pixels, drawn at S device pixels each."""

    def __init__(self, w, h, S=2, bg=BG):
        self.w, self.h, self.S = w, h, S
        self.im = Image.new("RGBA", (w * S, h * S), rgba(bg))
        self.d = ImageDraw.Draw(self.im)
        self._fonts = {}

    def p(self, v):
        return int(round(v * self.S))

    def font(self, face, size):
        key = (face, size)
        if key not in self._fonts:
            path = {
                "pixel": f"{FONTS}/press-start-2p.ttf",
                "black": f"{FONTS}/archivo-black.ttf",
            }.get(face) or INTER % {"regular": "Regular", "medium": "Medium", "semi": "SemiBold", "bold": "Bold", "extra": "ExtraBold"}[face]
            self._fonts[key] = ImageFont.truetype(path, self.p(size))
        return self._fonts[key]

    def rect(self, x, y, w, h, fill=None, r=0, outline=None, width=1):
        box = [self.p(x), self.p(y), self.p(x + w) - 1, self.p(y + h) - 1]
        kw = dict(fill=rgba(fill) if fill else None, outline=rgba(outline) if outline else None, width=self.p(width))
        if r:
            self.d.rounded_rectangle(box, radius=self.p(r), **kw)
        else:
            self.d.rectangle(box, **kw)

    def over(self, x, y, w, h, fill, r=0):
        """A see-through fill (ImageDraw's own fills replace what is under them)."""
        layer = Image.new("RGBA", (self.p(w), self.p(h)), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        d.rounded_rectangle([0, 0, layer.width - 1, layer.height - 1], radius=self.p(r), fill=fill)
        self.im.alpha_composite(layer, (self.p(x), self.p(y)))

    def glow(self, x, y, w, h, color, spread=6, r=0):
        pad = self.p(spread * 3)
        layer = Image.new("RGBA", (self.p(w) + 2 * pad, self.p(h) + 2 * pad), (0, 0, 0, 0))
        ImageDraw.Draw(layer).rounded_rectangle([pad, pad, pad + self.p(w), pad + self.p(h)], radius=self.p(r), fill=rgba(color))
        layer = layer.filter(ImageFilter.GaussianBlur(self.p(spread)))
        self.im.alpha_composite(layer, (self.p(x) - pad, self.p(y) - pad))

    def gradient(self, x, y, w, h, c1, c2, r=0):
        W, H = self.p(w), self.p(h)
        a, b = rgba(c1), rgba(c2)
        row = Image.new("RGBA", (W, 1))
        row.putdata([tuple(int(a[i] + (b[i] - a[i]) * t / max(1, W - 1)) for i in range(4)) for t in range(W)])
        g = row.resize((W, H))
        mask = Image.new("L", (W, H), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, W - 1, H - 1], radius=self.p(r), fill=255)
        self.im.paste(g, (self.p(x), self.p(y)), mask)

    def text(self, x, y, s, face="regular", size=13, fill=TEXT, anchor="la", spacing=4):
        self.d.multiline_text((self.p(x), self.p(y)), s, font=self.font(face, size), fill=rgba(fill), anchor=anchor,
                              spacing=self.p(spacing), align={"l": "left", "m": "center", "r": "right"}[anchor[0]])

    def width(self, s, face="regular", size=13):
        return self.d.textlength(s, font=self.font(face, size)) / self.S

    def sprite(self, src, x, y, scale=1.0, flip=False):
        """A pixel drawing, `scale` CSS px to a pixel, its top left at x, y. Returns its CSS size."""
        im = (Image.open(src) if isinstance(src, str) else src).convert("RGBA")
        if flip:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        out = im.resize((max(1, self.p(im.width * scale)), max(1, self.p(im.height * scale))), Image.NEAREST)
        self.im.alpha_composite(out, (self.p(x), self.p(y)))
        return im.width * scale, im.height * scale

    def picture(self, src, x, y, w, h):
        im = (Image.open(src) if isinstance(src, str) else src).convert("RGBA").resize((self.p(w), self.p(h)), Image.LANCZOS)
        self.im.alpha_composite(im, (self.p(x), self.p(y)))

    def grid(self, rows, ink, x, y, scale):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch in ink:
                    self.rect(x + i * scale, y + j * scale, scale, scale, ink[ch])

    def piece(self, code, x, y, size):
        px = self.p(size)
        path = f"{PIECES}/{code}-{px}.png"
        if not os.path.exists(path):
            subprocess.run(["node", os.path.join(HERE, "pieces.mjs"), PIECES, str(px)], check=True)
        self.im.alpha_composite(Image.open(path).convert("RGBA"), (self.p(x), self.p(y)))

    # ---- the board ----
    def board(self, x, y, side, fen=START, last=(), coords=True, turn_line=False, glow=None, won=False):
        """A board of `side` CSS px, White at the bottom. `last`: squares of the last move ("c2", "c4")."""
        s = side / 8
        if glow:
            self.glow(x, y, side, side, glow, spread=5)
        if turn_line:  # the green line the real board has over and under it on your move
            self.rect(x, y - 5, side, 3, GREEN)
            self.rect(x, y + side + 2, side, 3, GREEN)
        for r in range(8):
            for f in range(8):
                self.rect(x + f * s, y + r * s, s, s, SQ_LIGHT if (r + f) % 2 == 0 else SQ_DARK)
        for sq in last:
            f, r = "abcdefgh".index(sq[0]), 8 - int(sq[1])
            self.over(x + f * s, y + r * s, s, s, SQ_LAST)
        if coords:
            size = max(5.5, s * 0.19)
            for r in range(8):
                on_dark = r % 2 == 1
                self.text(x + s * 0.06, y + r * s + s * 0.04, str(8 - r), "bold", size,
                          (255, 255, 255, 235) if on_dark else (72, 58, 40, 204))
            for f in range(8):
                on_dark = (7 + f) % 2 == 1
                self.text(x + f * s + s * 0.95, y + 8 * s - s * 0.04, "ABCDEFGH"[f], "bold", size,
                          (255, 255, 255, 235) if on_dark else (72, 58, 40, 204), anchor="rd")
        for r, row in enumerate(fen.split()[0].split("/")):
            f = 0
            for ch in row:
                if ch.isdigit():
                    f += int(ch)
                    continue
                self.piece(("w" if ch.isupper() else "b") + ch.lower(), x + f * s, y + r * s, s)
                f += 1
        if won:
            self.over(x, y, side, side, (255, 255, 255, 120))

    # ---- the boss battle's fixed parts ----
    def gear(self, cx, cy, r=8, color="#3a3d45"):
        for i in range(8):
            import math
            a = i * math.pi / 4
            self.d.line([self.p(cx), self.p(cy), self.p(cx + math.cos(a) * (r + 1.5)), self.p(cy + math.sin(a) * (r + 1.5))],
                        fill=rgba(color), width=self.p(3.2))
        self.d.ellipse([self.p(cx - r + 1.5), self.p(cy - r + 1.5), self.p(cx + r - 1.5), self.p(cy + r - 1.5)], fill=rgba(color))
        self.d.ellipse([self.p(cx - 3), self.p(cy - 3), self.p(cx + 3), self.p(cy + 3)], fill=rgba(BG))

    def top_line(self, x, y, strong, rest, gear_x):
        self.text(x, y, strong, "bold", 15, "#3a3d45", anchor="lm")
        self.text(x + self.width(strong, "bold", 15), y, rest, "semi", 15, "#7b8698", anchor="lm")
        self.gear(gear_x, y)

    def pill(self, x, y, w, words, clock, h=32, arrows=True):
        """The row under the board: the line of words and your clock, the two step buttons at its ends."""
        inner_x, inner_w = x, w
        if arrows:
            for bx, ch in ((x, "\u00ab"), (x + w - h, "\u00bb")):
                self.rect(bx, y, h, h, "#e9e7e1", r=h / 2)
                self.text(bx + h / 2, y + h / 2 - 1, ch, "semi", 16, "#b9bcc4", anchor="mm")
            inner_x, inner_w = x + h + 6, w - 2 * (h + 6)
        self.rect(inner_x, y, inner_w, h, "#ffffff", r=h / 2)
        cw = self.width(clock, "extra", 17)
        self.text(inner_x + inner_w - 12, y + h / 2, clock, "extra", 17, TEXT, anchor="rm")
        self.text(inner_x + (inner_w - cw - 12) / 2 + 4, y + h / 2, words, "semi", 12.5, TEXT, anchor="mm")

    def bubble(self, x, y, w, lines, tail="right", size=8):
        """The God King's words: the pixel font on cream, a hard border and a hard shadow."""
        h = 14 + len(lines) * (size + 5)
        self.rect(x + 3, y + 3, w, h, "#3b3322")
        self.rect(x, y, w, h, "#fdf8e4", outline="#23252b", width=2)
        if tail == "right":
            ty = y + h / 2
            self.d.polygon([(self.p(x + w - 1), self.p(ty - 6)), (self.p(x + w + 9), self.p(ty)), (self.p(x + w - 1), self.p(ty + 6))], fill=rgba("#fdf8e4"), outline=rgba("#23252b"))
            self.rect(x + w - 2, ty - 5, 2, 10, "#fdf8e4")
        elif tail == "down":
            tx = x + w * 0.7
            self.d.polygon([(self.p(tx - 6), self.p(y + h - 1)), (self.p(tx), self.p(y + h + 9)), (self.p(tx + 6), self.p(y + h - 1))], fill=rgba("#fdf8e4"), outline=rgba("#23252b"))
            self.rect(tx - 5, y + h - 2, 10, 2, "#fdf8e4")
        for i, line in enumerate(lines):
            self.text(x + 9, y + 8 + i * (size + 5), line, "pixel", size, "#23252b")
        return h

    def crowns(self, cx, y, n=3, scale=1.5):
        w = 12 * scale
        x = cx - (n * w + (n - 1) * 2) / 2
        for i in range(n):
            self.grid(CROWN, INK, x + i * (w + 2), y, scale)

    def save(self, path):
        self.im.convert("RGB").save(path)


def sheet(panels, captions, title, note_lines, out, gap=40, bg="#22242a"):
    """Screens side by side on a dark sheet, a caption over each, a title and a few lines of words over all."""
    S = panels[0].S
    f_title = ImageFont.truetype(INTER % "Bold", 30 * S // 2)
    f_cap = ImageFont.truetype(INTER % "SemiBold", 22 * S // 2)
    f_note = ImageFont.truetype(INTER % "Regular", 19 * S // 2)
    g = gap * S // 2
    top = g + 46 * S // 2 + len(note_lines) * 28 * S // 2 + g // 2
    cap_h = 64 * S // 2
    W = sum(p.im.width for p in panels) + g * (len(panels) + 1)
    H = top + cap_h + max(p.im.height for p in panels) + g
    im = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(im)
    d.text((g, g), title, font=f_title, fill="#ffffff")
    for i, line in enumerate(note_lines):
        d.text((g, g + 46 * S // 2 + i * 28 * S // 2), line, font=f_note, fill="#c9ccd4")
    x = g
    for p, cap in zip(panels, captions):
        d.multiline_text((x, top), cap, font=f_cap, fill="#ffe08a", spacing=6)
        im.paste(p.im.convert("RGB"), (x, top + cap_h))
        x += p.im.width + g
    im.save(out)
