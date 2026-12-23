"""tutstart-flash.py <folder> <home|tower>: how bright each of the 24 pictures in a watch-tutstart strip is, in order (0 is black). A bright one between two blacks is a flash of the page under the tutorial."""
import sys,glob,os
from PIL import Image,ImageStat
for f in sorted(glob.glob(f'{sys.argv[1]}/start-{sys.argv[2]}--*.png')):
    i=Image.open(f).convert('L')
    w=i.width//8; h=i.height//3; b=[]
    for n in range(24):
        c=i.crop((n%8*w+w//4,n//8*h+h//4,n%8*w+3*w//4,n//8*h+3*h//4)); b.append(round(ImageStat.Stat(c).mean[0]))
    print(os.path.basename(f).split('--')[1][:-4],b)
