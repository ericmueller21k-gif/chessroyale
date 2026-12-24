import json,glob,sys
from collections import Counter
for f in sorted(glob.glob(sys.argv[1]+'/cover-*.json')):
    R=json.load(open(f)); chat=[r for r in R if r[4]]; print(f.split('/')[-1],'frames with words',len(R),'Chat open',len(chat),'typing',sum(r[6] for r in chat),'picker',sum(r[5] for r in chat))
    ep=[]
    for i,r in enumerate(R):
        c=max(r[2],r[3])
        if c>0.5:
            if ep and r[0]-ep[-1]['e']<60 and ep[-1]['n']==r[1]: ep[-1]['e']=r[0]; ep[-1]['m']=max(ep[-1]['m'],c); ep[-1]['row']=max(ep[-1]['row'],r[2])
            else: ep.append(dict(s=r[0],e=r[0],m=c,row=r[2],n=r[1],pick=r[5],typ=r[6]))
    for x in sorted(ep,key=lambda x:-x['m'])[:8]: print(f"   {x['m']} px (field {x['row']}) for {x['e']-x['s']} ms, {x['n']} letters, picker {x['pick']}, typed {x['typ']}, at {x['s']}")
