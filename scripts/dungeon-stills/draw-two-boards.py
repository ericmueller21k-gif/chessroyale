"""The two-board match, drawn to scale (round 3: the gingerbread man and the little snowman):
`python3 scripts/dungeon-stills/draw-two-boards.py <frames dir> <God King frames dir> <out dir>`

Writes 3-two-boards-phone.png (the brief's split beside a layout that gives the boards more of the phone) and
4-two-boards-computer.png (stacked as the brief says, and side by side as an option). Every size and place of the fixed
parts is the real boss battle's, measured off its key-size sheet (claude/solo-boss-size-stills); the pieces, the minions
and the God King are the game's own drawings. A mockup: no screen exists yet.
"""
import sys
from PIL import Image
from ui import UI, sheet, TEXT, MUTED, GREEN

FR, GK, OUT = sys.argv[1], sys.argv[2], sys.argv[3]

TOP = "r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R"  # 1. e4 e5 2. Nf3 Nc6 3. Bb5 a6: your move
BOTTOM = "rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR"  # 1. d4 Nf6 2. c4: the snowman's move
MINIONS = [
    dict(name="Gingerbread man", sprite=f"{FR}/minion-gingerbread-man-idle-0.png", clock="9:52", fen=TOP, last=("a7", "a6"), yours=True),
    dict(name="Little snowman", sprite=f"{FR}/minion-little-snowman-idle-0.png", clock="9:47", fen=BOTTOM, last=("c2", "c4"), yours=False),
]
CLOCK = "9:41"
WORDS = "Your move on the top board."
SHORT = "Your move."  # a 360 px phone has no room for more beside the clock; the green lines say which board
KING_LINE = ["Think twice, move", "once. I'll guard", "the rest."]


def trimmed(path):
    im = Image.open(path).convert("RGBA")
    return im.crop(im.getbbox())


KING = trimmed(f"{GK}/god-king-idle-0.png")


def clock_chip(ui, cx, y, clock, running, w=58, h=20):
    ui.rect(cx - w / 2, y, w, h, "#2a2c33" if running else "#ffffff", r=h / 2, outline=None if running else "#dedbd3")
    ui.text(cx, y + h / 2, clock, "bold", 12, "#ffffff" if running else MUTED, anchor="mm")


def state(ui, cx, y, m, size=10.5):
    if m["yours"]:
        ui.text(cx, y, "Your move", "bold", size, GREEN, anchor="ma")
    else:
        ui.text(cx, y, "Thinking", "semi", size, MUTED, anchor="ma")


def side_minion(ui, x, y, w, m, scale=2):
    """A minion beside its board: its figure, its name, its clock, whose move it is."""
    im = Image.open(m["sprite"])
    ui.sprite(im, x + (w - im.width * scale) / 2, y, scale)
    ny = y + im.height * scale + 2
    words = m["name"].split(" ")
    ui.text(x + w / 2, ny, "\n".join(words) if ui.width(m["name"], "bold", 12) > w else m["name"], "bold", 12, TEXT, anchor="ma", spacing=2)
    ny += 30 if ui.width(m["name"], "bold", 12) > w else 17
    clock_chip(ui, x + w / 2, ny + 2, m["clock"], not m["yours"])
    state(ui, x + w / 2, ny + 27, m)


def king_corner(ui, bubble_xy, bubble_w, king_xy, king_scale, pawn_xy, pawn_px, tail="right"):
    ui.bubble(bubble_xy[0], bubble_xy[1], bubble_w, KING_LINE, tail=tail)
    ui.piece("wp", pawn_xy[0], pawn_xy[1], pawn_px)
    w, h = ui.sprite(KING, king_xy[0], king_xy[1], king_scale)
    ui.crowns(king_xy[0] + w / 2, king_xy[1] + h + 3, 3, 1.5 if king_scale < 2 else 2)


# ---- phones ----
def phone_brief():
    """360 x 640, the brief as written: the height one board has (303 px) split between two boards."""
    ui = UI(360, 640)
    ui.top_line(22, 28, "DUNGEON", " \u00b7 round 3", 334)
    ui.gradient(22, 52, 316, 98, "#3a1218", "#1a1026", r=12)
    for i, m in enumerate(MINIONS):
        im = Image.open(m["sprite"])
        x = 30 + i * 158
        ui.sprite(im, x, 57, 2)
        ui.text(x + 82, 86, m["name"].replace(" ", "\n"), "bold", 12.5, "#ffffff", spacing=2)
    side = 147
    bx = 185
    for i, m in enumerate(MINIONS):
        by = 157 + i * (side + 9)
        ui.board(bx, by, side, m["fen"], m["last"], turn_line=m["yours"])
        ui.text(28, by + 40, ("Top board" if i == 0 else "Bottom board"), "semi", 11, MUTED)
        ui.text(28, by + 56, m["name"], "bold", 13, TEXT)
        clock_chip(ui, 57, by + 78, m["clock"], not m["yours"])
        state(ui, 57, by + 104, m)
    ui.pill(28, 474, 304, SHORT, CLOCK)
    ui.rect(32, 556, 186, 80, "#ffffff", r=10)
    king_corner(ui, (32, 514), 172, (276, 512), 0.82, (226, 522), 44)
    return ui


def phone_more(w, h):
    """The boards get the boss bar's room too, each minion beside its board."""
    ui = UI(w, h)
    small = h < 700
    x0 = 28 if small else 14
    cw = w - 2 * x0
    ui.top_line(x0 - 6 if small else x0 + 2, 28, "DUNGEON", " \u00b7 round 3", w - 26)
    side = 200 if small else 256
    col = cw - side - 8
    top = 57
    gap = 11
    for i, m in enumerate(MINIONS):
        by = top + i * (side + gap)
        ui.board(x0 + col + 8, by, side, m["fen"], m["last"], turn_line=m["yours"])
        side_minion(ui, x0, by + (4 if small else 22), col, m)
    py = top + 2 * side + gap + 8
    ui.pill(x0, py, cw, SHORT if small else WORDS, CLOCK)
    if small:
        ui.rect(32, py + 82, 186, 640 - (py + 82) - 4, "#ffffff", r=10)
        king_corner(ui, (32, py + 40), 172, (276, py + 38), 0.82, (226, py + 48), 44)
    else:
        ly = py + 44
        ui.rect(x0, ly, 236, h - ly - 8, "#ffffff", r=10)
        ui.text(x0 + 12, ly + 62, "Top board", "semi", 11, MUTED)
        ui.text(x0 + 12, ly + 78, "1. e4 e5  2. Nf3 Nc6  3. Bb5 a6", "regular", 12, TEXT)
        ui.text(x0 + 12, ly + 104, "Bottom board", "semi", 11, MUTED)
        ui.text(x0 + 12, ly + 120, "1. d4 Nf6  2. c4", "regular", 12, TEXT)
        king_corner(ui, (x0 + 18, ly + 4), 196, (x0 + 250, ly + 2), 1.5, (x0 + 266, ly + 128), 76)
    return ui


# ---- a computer (1366 x 768) ----
def rail(ui):
    ui.rect(0, 0, 96, 768, "#f6f4ef")
    ui.rect(95, 0, 1, 768, "#e2dfd7")
    ui.text(56, 40, "HC", "black", 19, "#15171b", anchor="mm")
    for i, y in enumerate((98, 150, 202, 254, 306, 358, 410, 462, 514, 566)):
        if i == 2:
            ui.d.ellipse([ui.p(38), ui.p(y - 18), ui.p(74), ui.p(y + 18)], fill=(42, 44, 51, 255), outline=(200, 134, 13, 255), width=ui.p(2))
            ui.piece("wp", 44, y - 13, 24)
        else:
            ui.rect(48, y - 8, 16, 16, None, r=4, outline="#c8860d", width=1.6)
    ui.gear(56, 724, 8, "#c8860d")


def computer_bar(ui, x, w, right):
    ui.gradient(x, 10, w, 48, "#3a1218", "#1a1026", r=10)
    ui.text(x + 18, 26, "Round 3 of 8", "bold", 14, "#ffffff", anchor="lm")
    ui.text(x + 18, 44, "Two minions at once", "medium", 10.5, "#c9c3d6", anchor="lm")
    ui.text(x + w - 16, 26, right, "bold", 11.5, "#f29bb0", anchor="rm")


def computer_side(ui, first="Top board", second="Bottom board"):
    ui.gear(1344, 38, 8)
    ui.rect(1032, 68, 330, 367, "#111318", r=8)
    ui.rect(1032, 68, 330, 26, "#191c22", r=8)
    ui.text(1042, 81, "Moves", "bold", 11.5, "#eef0f4", anchor="lm")
    ui.text(1042, 112, first, "semi", 10.5, "#9aa2b1", anchor="lm")
    ui.text(1042, 132, "1.  e4  e5      2.  Nf3  Nc6      3.  Bb5  a6", "regular", 12, "#eef0f4", anchor="lm")
    ui.rect(1042, 252, 310, 1, "#262a33")
    ui.text(1042, 272, second, "semi", 10.5, "#9aa2b1", anchor="lm")
    ui.text(1042, 292, "1.  d4  Nf6      2.  c4", "regular", 12, "#eef0f4", anchor="lm")
    king_corner(ui, (1148, 468), 196, (1168, 545), 2.4, (1034, 582), 124, tail="down")


def computer_stacked():
    ui = UI(1366, 768)
    rail(ui)
    computer_bar(ui, 364, 640, "Win both boards to win the round")
    side = 312
    bx = 364 + (640 - side) // 2
    for i, m in enumerate(MINIONS):
        by = 68 + i * (side + 14)
        ui.board(bx, by, side, m["fen"], m["last"], turn_line=m["yours"])
        im = Image.open(m["sprite"])
        ui.sprite(im, 364 + (bx - 364 - im.width * 3) / 2 - 6, by + 60, 3)
        cx = 364 + (bx - 364) / 2 - 6
        ui.text(cx, by + 60 + 136, m["name"], "bold", 14, TEXT, anchor="ma")
        clock_chip(ui, cx, by + 60 + 160, m["clock"], not m["yours"], 66, 22)
        rx = bx + side + (1004 - bx - side) / 2
        ui.text(rx, by + side / 2 - 22, "Top board" if i == 0 else "Bottom board", "semi", 12, MUTED, anchor="ma")
        state(ui, rx, by + side / 2 - 2, m, 14)
    ui.pill(364, 714, 640, WORDS, CLOCK)
    computer_side(ui)
    return ui


def computer_across():
    ui = UI(1366, 768)
    rail(ui)
    x0, x1 = 110, 1004
    computer_bar(ui, x0, x1 - x0, "Win both boards to win the round")
    side = 432
    gap = x1 - x0 - 2 * side
    for i, m in enumerate(MINIONS):
        bx = x0 + i * (side + gap)
        im = Image.open(m["sprite"])
        ui.sprite(im, bx + 4, 64, 2)
        ui.text(bx + 96, 96, m["name"], "bold", 15, TEXT, anchor="lm")
        clock_chip(ui, bx + 96 + 33, 110, m["clock"], not m["yours"], 66, 22)
        if m["yours"]:
            ui.text(bx + side - 4, 122, "Your move", "bold", 13, GREEN, anchor="rm")
        else:
            ui.text(bx + side - 4, 122, "Thinking", "semi", 13, MUTED, anchor="rm")
        ui.board(bx, 160, side, m["fen"], m["last"], turn_line=m["yours"])
    ui.pill(x0, 606, x1 - x0, WORDS.replace("top", "left"), CLOCK)
    computer_side(ui, "Left board", "Right board")
    return ui


sheet(
    [phone_brief(), phone_more(360, 640), phone_more(390, 844)],
    ["A. The brief as written, small phone 360 x 640\nSquares are 18 px (one board alone: 38 px)",
     "B. Proposed, small phone 360 x 640\nSquares are 25 px",
     "C. Proposed, phone 390 x 844\nSquares are 32 px (one board alone: 45 px)"],
    "The two-board match on phones (round 3)",
    ["A splits the height one board has today, as the brief says. B and C give the boards the boss bar's room as well,",
     "and each minion stands beside its board with its own clock. Your pawn, your one clock and the God King stay where they are."],
    f"{OUT}/3-two-boards-phone.png",
)
sheet(
    [computer_stacked()],
    ["D. Stacked, as the brief says, laptop 1366 x 768. Squares are 39 px (one board alone: 80 px)"],
    "The two-board match on a computer (round 3)",
    ["The height one board has today, split between two boards. Each minion stands left of its board."],
    f"{OUT}/4-two-boards-computer.png",
)
sheet(
    [computer_across()],
    ["E. An option nobody asked for: side by side, laptop 1366 x 768. Squares are 54 px"],
    "The two-board match on a computer, side by side",
    ["The same screen with the boards beside each other. Phones would stay stacked."],
    f"{OUT}/5-two-boards-computer-side-by-side.png",
)
print("ok")
