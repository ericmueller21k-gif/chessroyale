import json,glob,sys
# champbox-report.py <folder>: per player and size, each line he said: blinks, moves (px, and what changed then), what it lay on, how long it wasn't shown
def hit(a,b,m=1): return bool(a and b and min(a[2],b[2])-max(a[0],b[0])>m and min(a[3],b[3])-max(a[1],b[1])>m)
for f in sorted(glob.glob(sys.argv[1]+'/champbox-*.json')):
    W,H,R=json.load(open(f)); print('==',f.split('/')[-1],len(R),'changes'); lines=[]
    for i,r in enumerate(R):
        t,ph,txt,shown,tail,box,you,tab,line,feed,inp,fig,mates=r; end=R[i+1][0] if i+1<len(R) else t
        if not txt: lines.append(None); continue
        if not lines or lines[-1] is None or lines[-1]['txt']!=txt: lines.append(dict(txt=txt,t=t,runs=[]))
        lines[-1]['runs'].append((t,end-t,shown,tail,box,you,tab,line,feed,inp,fig,mates))
    tot=dict(lines=0,never=0,blinks=0,jumps=0)
    for l in [x for x in lines if x]:
        rs=l['runs']; tot['lines']+=1; notes=[]; seen=[r for r in rs if r[2]]; none=sum(r[1] for r in rs if r[3]=='none')
        if not seen: tot['never']+=1; notes.append(f"NEVER SHOWN {sum(r[1] for r in rs)} ms tab {rs[0][6]}")
        elif none: notes.append(f"quiet {none} of {sum(r[1] for r in rs)} ms")
        up=False; gap=0
        for r in rs:
            if r[2]:
                if up and gap: tot['blinks']+=1; notes.append(f"BLINK {gap} ms at {r[0]-l['t']} ({r[6]})")
                up=True; gap=0
            elif up: gap+=r[1]
        prev=None
        for r in seen:
            b=r[4]
            if prev and (abs(b[2]-prev[4][2])>3 or abs(b[1]-prev[4][1])>3 and abs(b[3]-prev[4][3])>3):
                tot['jumps']+=1; why='tab' if prev[6]!=r[6] else 'row' if prev[5]!=r[5] else 'chat' if prev[7]!=r[7] else '?'; notes.append(f"moves {prev[4]}>{b} at {r[0]-l['t']} by {why}")
            prev=r
        for nm,ix in (('your row',5),('newest line',7),('chat field',9),('himself',10)):
            ms=sum(r[1] for r in seen if hit(r[4],r[ix],3) and (nm!='newest line' or r[8] and r[7] and r[7][1]>=r[8][1]-3 and r[7][3]<=r[8][3]+3))
            if ms>50: notes.append(f"over {nm} {ms} ms")
        ms=sum(r[1] for r in seen if any(hit(r[4],m,3) for m in r[11]));  
        if ms>50: notes.append(f"over a teammate {ms} ms")
        off=[r for r in seen if r[4][0]<0 or r[4][2]>W or r[4][3]>H]
        if off: notes.append(f"OFF SCREEN {off[0][4]}")
        if notes and (len(sys.argv)<3 or sys.argv[2]!='short'): print(f"  {l['txt'][:46]!r} {len(l['txt'])}: "+'; '.join(notes[:7]))
    print('  TOTAL',tot)
