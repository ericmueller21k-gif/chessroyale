"""box-waits.py <before's watch-tutorial folder> <after's folder> [least ms, 150]: how long nobody talks between one line and the next step's first, step by step, and where that grew by more than the least."""
import json,glob,os,sys
least=int(sys.argv[3]) if len(sys.argv)>3 else 150
def waits(f):
    R=(json.load(open(f)).get('moves') or {}).get('rows') or []; W={}; end=None; prev=None
    # (A row is written when something changes: he stops at the first one that isn't his line.)
    for r in R:
        if r['state']=='line' and r['box'] and r['o']>=.5:
            if prev is not None and r['step']!=prev and r['step'] not in W: W[r['step']]=r['t']-end if end is not None else 0
            prev=r['step']; end=None
        elif prev is not None and end is None: end=r['t']
    return W
tot={}
for f in sorted(glob.glob(f'{sys.argv[2]}/tut-*--*.json')):
    g=f'{sys.argv[1]}/{os.path.basename(f)}'
    if not os.path.exists(g): print(os.path.basename(f),'no before'); continue
    A,B=waits(g),waits(f); L=[(B[s]-A[s],s,A[s],B[s]) for s in B if s in A]; big=sorted([x for x in L if x[0]>least],reverse=True)
    print(os.path.basename(f)[4:-5],len(L),'steps; sum',sum(x[0] for x in L),'ms;',' '.join(f'{s} {a}>{b}' for _,s,a,b in big) or 'none longer')
