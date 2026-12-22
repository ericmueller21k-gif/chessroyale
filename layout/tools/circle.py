"""Draws a red box on a still and saves it as a finding's picture.
python3 circle.py <still.png> <layout/found/NN-size.webp> x,y,w,h [x,y,w,h ...]   (the still's own pixels; --width N shrinks it)"""
import sys
from PIL import Image, ImageDraw
a = sys.argv[1:]
width = None
if "--width" in a:
    i = a.index("--width"); width = int(a[i + 1]); del a[i:i + 2]
im = Image.open(a[0]).convert("RGB"); d = ImageDraw.Draw(im)
t = max(4, im.width // 250)
for b in a[2:]:
    x, y, w, h = map(int, b.split(","))
    box = [max(0, x - t), max(0, y - t), min(im.width - 1, x + w + t), min(im.height - 1, y + h + t)]
    d.rounded_rectangle([box[0] - 2, box[1] - 2, box[2] + 2, box[3] + 2], 12, outline="white", width=t + 4)
    d.rounded_rectangle(box, 10, outline=(230, 0, 40), width=t)
if width and im.width > width: im = im.resize((width, im.height * width // im.width), Image.LANCZOS)
im.save(a[1], "WEBP", quality=82, method=6)
