"""raidline-report.py <folder>: for each file of watch-raidline, each line of the champion, how long it lies on a row of the players' list, and how much of the row's width."""
import json,glob,sys,os
for f in sorted(glob.glob(sys.argv[1]+'/raidline--*.json')):
    F=json.load(open(f))['frames']; T={}; L=sorted({a[2] for a in F},key=lambda x:-len(x))
    for a,b in zip(F,F[1:]):
        t,B,w,R=a
        if not B: continue
        w=next((x for x in L if x.startswith(w)),w); k=T.setdefault(w,[0,[0]*4,[0]*4]); d=b[0]-t; k[0]+=d
        R=[r for r in R if r[3]-r[1]<40]
        for i,r in enumerate(R[:4]):
            W=min(B[2],r[2])-max(B[0],r[0]); H=min(B[3],r[3])-max(B[1],r[1])
            if W>4 and H>3: k[1][i]+=d; k[2][i]=max(k[2][i],round(100*W/(r[2]-r[0])))
    print(os.path.basename(f)[10:-5])
    for w,(d,c,p) in T.items(): print(f'   {d/1000:4.1f} s  rows covered (s): {[round(x/1000,1) for x in c]}  width %: {p}  "{w}"')
