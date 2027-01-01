# Checker: how much 400 rating points are worth, each position held fixed. Maia's own slope (the same positions priced 400 lower and higher),
# and real people's: Maia's chances at four levels joined by a line for each position, then the slope people's own moves ask for.
#   python3 slope.py <folder of ideas-checker, with -400, 400 and -120 beside it>
import json,glob,sys,random,math
import numpy as np
B=sys.argv[1].rstrip('/')
def load(d):
    out={}
    for f in glob.glob(d+'/judged-*.jsonl'):
        for l in open(f):
            try:o=json.loads(l)
            except Exception:continue
            out[o['key'],o['g']]=o['plies']
    return out
S={}
for l in open(B+'/sides.jsonl'):
    s=json.loads(l); S[s['key'],s['g']]=s
J={d:load(B+(str(d) if d else '')) for d in(0,-120,-400,400)}
lg=lambda p:math.log(max(1e-4,min(1-1e-4,p))/(1-max(1e-4,min(1-1e-4,p))))
rows=[]; who={}
for k,s in S.items():
    if not all(k in J[d] for d in J): continue
    at={d:{j['ply']:j for j in J[d][k] if j.get('m')} for d in J}
    for ply,j in at[0].items():
        e=sorted(j['scores'],key=lambda x:-x[1])
        if not .03<e[0][1]<.97: continue
        # (Only where the judge's 8 listed moves reach past `good`: a move it never scored is surely a mistake.)
        if j['m']['legal']>8 and e[0][1]-min(x[1] for x in j['scores'][:8])<=.05: continue
        sets=[{e[0][0]},{x[0] for i,x in enumerate(e) if i<3 or e[0][1]-x[1]<=.01},{x[0] for i,x in enumerate(e) if i<3 or e[0][1]-x[1]<=.05}]
        mv=s['moves'][ply]
        rows.append((who.setdefault(s['key'],len(who)),s['rating'],[(mv in q,lg(sum(p for m,p in at[-400][ply]['maia'] if m in q)),lg(sum(p for m,p in at[-120][ply]['maia'] if m in q)),lg(sum(p for m,p in at[400][ply]['maia'] if m in q))) for q in sets]))
print(len(who),'people',len(rows),'moves'); W=np.array([r[0] for r in rows]); R=np.array([(r[1]-1500)/400 for r in rows])
def logit(y,off,x):
    b=np.zeros(2); X=np.stack([np.ones_like(x),x],1)
    for _ in range(20):
        p=1/(1+np.exp(-(X@b+off))); b=b+np.linalg.solve((X*(p*(1-p))[:,None]).T@X+1e-6*np.eye(2),X.T@(y-p))
    return b
random.seed(3)
for i,(nm,model) in enumerate((('the best move',.27),('best, 2nd, 3rd or within 1 point',.34),('the same or within 5 points',.42))):
    y=np.array([r[2][i][0] for r in rows],float); lo,own,hi=(np.array([r[2][i][k] for r in rows]) for k in(1,2,3))
    p=1/(1+np.exp(-own)); w=p*(1-p); maia=float((w*(hi-lo)).sum()/w.sum()/2)
    # Real people's: each position's difficulty is Maia's chance at 1500 (its own line), so the slope left is what 400 points add.
    per=(hi-lo)/2; base=own-per*R
    def real(ix): return logit(y[ix],base[ix],R[ix])[1]
    by=[np.where(W==k)[0] for k in range(len(who))]
    bs=sorted(real(np.concatenate([by[k] for k in random.choices(range(len(by)),k=len(by))])) for _ in range(300))
    print(f'{nm:34s} model {model:.2f}  Maia {maia:.2f}  real people {real(np.arange(len(y))):.2f} ({bs[7]:.2f} to {bs[292]:.2f})')
