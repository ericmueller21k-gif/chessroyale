"""Build the game screens' Archivo (packages/app/public/fonts/archivo-game.woff2) from archivo.woff2.
  pip install fonttools brotli && python3 scripts/build-game-font.py
The letters are Archivo's own. Two things differ, so nothing on a game screen moves (docs/decisions/2026-12-29-game-lettering.md):
- The line height is the one the game screens were laid out with (Arial's 1.149 against Archivo's 1.088). It is in the file because Safari
  has no ascent-override.
- Every digit has one width without asking for tabular-nums, as Arial's do (Archivo's own 1 is narrower at light weights)."""
import os
from fontTools.ttLib import TTFont
FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'packages', 'app', 'public', 'fonts')
UP, DOWN, GAP = 0.905, 0.212, 0.033  # Arial's line, in ems
font = TTFont(os.path.join(FONTS, 'archivo.woff2'))
em = font['head'].unitsPerEm
up, down, gap = round(UP * em), round(DOWN * em), round(GAP * em)
h, o = font['hhea'], font['OS/2']
h.ascent, h.descent, h.lineGap = up, -down, gap
o.sTypoAscender, o.sTypoDescender, o.sTypoLineGap = up, -down, gap
o.usWinAscent, o.usWinDescent = up, down
if 'MVAR' in font: del font['MVAR']  # (It would move those lines with the weight.)
names = 'zero one two three four five six seven eight nine'.split()
for table in font['cmap'].tables:
    for i, name in enumerate(names):
        if ord('0') + i in table.cmap: table.cmap[ord('0') + i] = name + '.tf'
font.flavor = 'woff2'
font.save(os.path.join(FONTS, 'archivo-game.woff2'))
