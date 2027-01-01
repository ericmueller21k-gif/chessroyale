# Checker: found per 1,000 with 95% ranges by person, and the gain over today on the same people. ranges.py <hits.jsonl> ...
import json,sys,random
random.seed(4); K=('every move','40% of moves','30% of moves','20% of moves','spikes of 2 to 8 moves, 4 games in 5')
for f in sys.argv[1:]:
    L=[json.loads(l) for l in open(f)]; n=L[0]['n']; print('##',f.split('/')[-1],n,'people')
    R={}
    for o in L:
        for k in K:
            h=[[] for _ in range(n)]
            for p,x in o['kinds'][k]: h[p].append(x)
            R[o['name'],k]=[sum(v)/len(v) for v in h]
    pick=[random.choices(range(n),k=n) for _ in range(4000)]
    rg=lambda v:(lambda b:(b[100],b[3899]))(sorted(1000*sum(v[i] for i in p)/n for p in pick))
    for k in K:
        t,m=R['today',k],R['refit+move after',k]; d=[b-a for a,b in zip(t,m)]
        print(f"{k:38s} "+'  '.join(f"{nm} {1000*sum(v)/n:.0f} ({rg(v)[0]:.0f} to {rg(v)[1]:.0f})" for nm,v in(('today',t),('move after',m),('gain',d))))
