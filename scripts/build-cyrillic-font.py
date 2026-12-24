"""Build the Cyrillic companions to Archivo and Archivo Black from Roboto Flex (OFL).
Usage: npm pack @fontsource-variable/roboto-flex@5.3.2, unpack it, then
  pip install fonttools brotli && python3 scripts/build-cyrillic-font.py <unpacked>/package/files
Writes packages/app/public/fonts/archivo-cyrillic.woff2 and archivo-black-cyrillic.woff2 (docs/decisions/2026-12-18-cyrillic-font.md).
Regular: one variable font, wght 100-900; each master is a Roboto Flex instance whose width (wdth) is solved so its Latin is as wide
as Archivo's at that weight, with lowercase and capital heights (YTLC, YTUC) set to Archivo's. Black: one static instance."""
import sys, copy
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.designspaceLib import DesignSpaceDocument, AxisDescriptor, SourceDescriptor
from fontTools import varLib, subset
import os, tempfile
FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'packages', 'app', 'public', 'fonts')
SRC_LAT = os.path.join(sys.argv[1], 'roboto-flex-latin-full-normal.woff2')
SRC_CYR = os.path.join(sys.argv[1], 'roboto-flex-cyrillic-full-normal.woff2')
ARCH = os.path.join(FONTS, 'archivo.woff2')
BLACK = os.path.join(FONTS, 'archivo-black.woff2')
TMP = tempfile.mkdtemp()
S = "Settings Language Sound effects Board theme Premoves Play Handbook Sign in Events Boss battle Profile SHOW MOVES Quick chat"
RANGE = list(range(0x400, 0x460)) + [0x490, 0x491]
BASE = dict(opsz=14, GRAD=0, slnt=0, XOPQ=96, YOPQ=79, XTRA=468, YTAS=750, YTDE=-203, YTFI=738, YTLC=526, YTUC=686)
def width(f, s):
    cmap = f.getBestCmap(); h = f['hmtx']; u = f['head'].unitsPerEm
    return sum(h[cmap[ord(c)]][0] for c in s if ord(c) in cmap) / u
def inst(src, wght, wdth):
    loc = dict(BASE); loc.update(wght=wght, wdth=wdth)
    return instantiateVariableFont(TTFont(src), loc, updateFontNames=False)
def solve(target, wght, src=SRC_LAT):
    lo, hi = 75.0, 151.0
    for _ in range(14):
        mid = (lo + hi) / 2
        if width(inst(src, wght, mid), S) < target: lo = mid
        else: hi = mid
    return round((lo + hi) / 2, 1)
def archivo_lines(font):
    """Archivo's line height in the file itself: Safari doesn't know ascent-override, so its Russian lines were 8% taller (Dec 24)."""
    lat = TTFont(ARCH); k = font['head'].unitsPerEm / lat['head'].unitsPerEm
    up, down = round(lat['hhea'].ascent * k), round(lat['hhea'].descent * k)
    h, o = font['hhea'], font['OS/2']
    h.ascent, h.descent, h.lineGap = up, down, 0
    o.sTypoAscender, o.sTypoDescender, o.sTypoLineGap = up, down, 0
def sub(font, out):
    archivo_lines(font)
    opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = ['*']; opts.name_IDs = ['*']; opts.notdef_outline = True
    s = subset.Subsetter(opts); s.populate(unicodes=RANGE); s.subset(font); font.flavor = 'woff2'; font.save(out)
WEIGHTS = [100, 400, 700, 800, 900]
ds = DesignSpaceDocument()
ax = AxisDescriptor(); ax.tag = 'wght'; ax.name = 'Weight'; ax.minimum = 100; ax.default = 400; ax.maximum = 900; ds.addAxis(ax)
for w in WEIGHTS:
    target = width(instantiateVariableFont(TTFont(ARCH), {'wght': w}), S)
    wd = solve(target, w)
    m = inst(SRC_CYR, w, wd)
    path = os.path.join(TMP, f'm{w}.ttf'); m.save(path)
    print('wght', w, 'wdth', wd, file=sys.stderr)
    src = SourceDescriptor(); src.path = path; src.location = {'Weight': w}; ds.addSource(src)
ds.write(os.path.join(TMP, 'cyr.designspace'))
vf, _, _ = varLib.build(os.path.join(TMP, 'cyr.designspace'))
sub(vf, os.path.join(FONTS, 'archivo-cyrillic.woff2'))
bt = width(TTFont(BLACK), S); bwd = solve(bt, 1000)
print('black wdth', bwd, file=sys.stderr)
sub(inst(SRC_CYR, 1000, bwd), os.path.join(FONTS, 'archivo-black-cyrillic.woff2'))
