"""cfsweep-report.py <watch-cfsweep folder>: the 50 v 50's row of numbers at every window: least room to the clock (as it is, and with the clock at its widest), between neighbors, how far left of the board it starts, words under it, and the type's size by width."""
import json,sys,collections
A=[r for r in json.load(open(sys.argv[1]+'/cfsweep.json')) if r.get('n')]; print(len(A),'rows at',len({r['at'] for r in A}),'windows')
for k,bad in (('gap',lambda r:r['gap'] is not None and r['gap']<4),('wide',lambda r:r['wide'] is not None and r['wide']<2),('near',lambda r:r['near']<5),('under',lambda r:r['under']),('window',lambda r:r['window']<0),('over',lambda r:r['over']<0)):
    B=[r for r in A if bad(r)]; print(f'{k}: {len(B)}',[(r['at'],r['row'],r[k]) for r in sorted(B,key=lambda r:r[k] if k!='under' else 0)[:6]], sorted({r['row'] for r in B}))
W=collections.defaultdict(list)
for r in A: W[int(r['at'].split('x')[0])].append(r)
for w,R in sorted(W.items()): print(w,'board',(min(r['board'] for r in R),max(r['board'] for r in R)),'type',sorted({r['val'] for r in R}),'label',sorted({r['label'] for r in R}),'gap',min((r['gap'] for r in R if r['gap'] is not None),default=None),'near',min(r['near'] for r in R),'left',min(r['left'] for r in R))
