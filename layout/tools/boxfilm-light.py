"""boxfilm-light.py <film folder>...: how bright the page's left edge and the whole picture are over a watch-boxfilm film: start, brightest in between, end. A page that goes bright and dark again after a tap blinks."""
import sys,glob,os
from PIL import Image,ImageStat
for d in sys.argv[1:]:
    F=sorted(glob.glob(d+'/*.jpg')); L=[]
    for f in F:
        i=Image.open(f).convert('L'); L.append((int(os.path.basename(f)[:-4]),ImageStat.Stat(i).mean[0]))
    if not L: print(d,'empty'); continue
    a=L[0][1]; e=L[-1][1]; top=max(L,key=lambda x:x[1]); half=(max(a,e)+top[1])/2; on=[t for t,b in L if b>half] if top[1]>max(a,e)*1.15 else []
    print(os.path.basename(d),f'start {a:.0f} end {e:.0f} brightest {top[1]:.0f} at {top[0]} ms;',f'BLINK {on[0]} to {on[-1]} ms' if on else 'no blink')
