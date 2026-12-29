"""Build the game screens' Archivo, packages/app/public/fonts/archivo-game.woff2 (docs/decisions/2026-12-29-game-lettering.md).
  pip install fonttools brotli
  npm pack @fontsource-variable/archivo@6.0.1 && tar xzf fontsource-variable-archivo-6.0.1.tgz
  python3 scripts/build-game-font.py package/files/archivo-latin-wdth-normal.woff2
The letters are Archivo's own. Four things differ from archivo.woff2, so everything on a game screen keeps the room it was laid out with:
- WIDTH and HEAVIEST: long names and scores fit the places Arial's fit (GitHub's letters), whose one bold is no wider at 800 or 900.
- The line height is Arial's (1.149, Archivo's is 1.088). It is in the file because Safari has no ascent-override.
- Every digit has one width without asking for tabular-nums, as Arial's do."""
import io
import os
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'packages', 'app', 'public', 'fonts')
WIDTH, HEAVIEST = 99, 700
UP, DOWN, GAP = 0.905, 0.212, 0.033  # Arial's line, in ems

font = instantiateVariableFont(TTFont(sys.argv[1]), {'wdth': WIDTH, 'wght': (100, HEAVIEST)})
em = font['head'].unitsPerEm
up, down, gap = round(UP * em), round(DOWN * em), round(GAP * em)
h, o = font['hhea'], font['OS/2']
h.ascent, h.descent, h.lineGap = up, -down, gap
o.sTypoAscender, o.sTypoDescender, o.sTypoLineGap = up, -down, gap
o.usWinAscent, o.usWinDescent = up, down
if 'MVAR' in font: del font['MVAR']  # (It would move those lines with the weight.)

one_width = {}
gsub = font['GSUB'].table
for record in gsub.FeatureList.FeatureRecord:
    if record.FeatureTag == 'tnum':
        for i in record.Feature.LookupListIndex:
            for sub in gsub.LookupList.Lookup[i].SubTable: one_width.update(sub.mapping)
for table in font['cmap'].tables:
    for digit in range(ord('0'), ord('9') + 1):
        if digit in table.cmap: table.cmap[digit] = one_width.get(table.cmap[digit], table.cmap[digit])

# (The same characters as archivo.woff2. Saved and read again first: the subsetter trips over a font just made.)
made = io.BytesIO()
font.save(made)
font = TTFont(io.BytesIO(made.getvalue()))
options = subset.Options(layout_features=['*'], name_IDs=['*'], notdef_outline=True)
cut = subset.Subsetter(options)
cut.populate(unicodes=TTFont(os.path.join(FONTS, 'archivo.woff2')).getBestCmap())
cut.subset(font)
font.flavor = 'woff2'
font.save(os.path.join(FONTS, 'archivo-game.woff2'))
