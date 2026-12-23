"""boxfilm-sheet.py <film folder> <out.png> [cols] [w] [most]: the film's frames, those that differ enough from the one before, with their time after the tap."""
import sys,glob,os
from PIL import Image,ImageDraw,ImageChops,ImageStat
d,o=sys.argv[1:3]; cols=int(sys.argv[3]) if len(sys.argv)>3 else 4; w=int(sys.argv[4]) if len(sys.argv)>4 else 480; most=int(sys.argv[5]) if len(sys.argv)>5 else 24
keep=[];last=None
for f in sorted(glob.glob(d+'/*.jpg')):
    i=Image.open(f).convert('RGB')
    if last is None or ImageStat.Stat(ImageChops.difference(i.resize((160,90)).convert('L'),last)).mean[0]>1.2: keep.append((os.path.basename(f)[:-4],i)); last=i.resize((160,90)).convert('L')
keep=keep[:most]; h=round(w*keep[0][1].height/keep[0][1].width); O=Image.new('RGB',(cols*(w+5),(h+17)*((len(keep)+cols-1)//cols)),'white'); D=ImageDraw.Draw(O)
for n,(t,i) in enumerate(keep): x,y=n%cols*(w+5),n//cols*(h+17); O.paste(i.resize((w,h),Image.LANCZOS),(x,y+14)); D.text((x+2,y+1),t.lstrip('0')+' ms after the tap',fill='black')
O.save(o); print(o,O.size,len(keep),'of',len(glob.glob(d+'/*.jpg')))
