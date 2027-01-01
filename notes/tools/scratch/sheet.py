from PIL import Image, ImageDraw, ImageFont
import glob
# crop the Ninja's column? first look at one frame
g=Image.open('ninja/stills/gifs/slash.gif'); g.seek(0); g.convert('RGB').save('eric/_f.png'); print(g.n_frames)
for f in sorted(glob.glob('ninja/stills/gifs/*.gif')):
    im=Image.open(f); t=0
    for i in range(im.n_frames): im.seek(i); t+=im.info['duration']
    print(f,im.n_frames,t,im.size)
