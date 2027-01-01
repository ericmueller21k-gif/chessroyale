# Checker: do today's people play the judge's best more than Maia at their level says, and does that grow late in the game? By person, resampled.
import json,glob,random,collections
B=__import__('sys').argv[1]
S={}
for l in open(B+'sides.jsonl'):
    s=json.loads(l); S[s['key'],s['g']]=s
GOOD=float(__import__('os').environ.get('GOOD','5')); ids={}; D=collections.defaultdict(list); T=collections.defaultdict(list); n=0
cut=[(0,16,'moves 1-8'),(16,28,'9-14'),(28,44,'15-22'),(44,400,'23 on')]
for f in glob.glob(B+'judged-*.jsonl'):
    for l in open(f):
        try: o=json.loads(l)
        except Exception: continue
        s=S.get((o['key'],o['g']))
        if not s: continue
        n+=1; w=ids.setdefault(o['key'],len(ids))
        for j in o['plies']:
            if not j.get('maia') or not j.get('scores') or len(j['scores'])<2: continue
            e=sorted(j['scores'],key=lambda x:-x[1])
            if not .03<e[0][1]<.97: continue
            ma=dict(map(tuple,j['maia'])); mv=s['moves'][j['ply']]
            # FULL=1: only where the judge's listed moves reach past `good`, so a move of Maia's it never scored is surely a mistake.
            if __import__('os').environ.get('FULL') and j.get('m') and j['m']['legal']>8 and e[0][1]-min(x[1] for x in j['scores'][:8])<=GOOD/100: continue
            # The crowd lane's classes: the judge's best; a mistake (not in its top three and GOOD points or more down); the rest.
            ok={x[0] for i,x in enumerate(e) if 0<i<3 or (i and e[0][1]-x[1]<=GOOD/100)}; q0=ma.get(e[0][0],0); q1=sum(ma.get(x,0) for x in ok)
            T[w].append((0 if j['ply']<20 else 1 if j['ply']<28 else 2,q0+1e-5,max(1e-4,1-q0-q1),q1+1e-5,0 if mv==e[0][0] else 2 if mv in ok else 1,s['level'],s['level']-s['rating']))
            if not j.get('m'): continue
            b=next(c[2] for c in cut if c[0]<=j['ply']<c[1])
            good=[x[0] for x in e if e[0][1]-x[1]<=.01]
            D[w].append((b,mv==e[0][0],ma.get(e[0][0],0),mv in good,sum(ma.get(x,0) for x in good)))
print(len(D),'people',n,'sides')
def gap(ws,b,i):
    v=[r for w in ws for r in D[w] if r[0]==b]; return 100*sum(r[i]-r[i+1] for r in v)/max(1,len(v)),len(v),100*sum(r[i] for r in v)/max(1,len(v))
random.seed(5); W=list(D)
for i,nm in ((1,"the judge's best"),(3,'within 1 point of it')):
    for c in cut:
        g,k,a=gap(W,c[2],i); bs=sorted(gap(random.choices(W,k=len(W)),c[2],i)[0] for _ in range(600))
        print(f'{nm:22s} {c[2]:10s} n {k:5d} played {a:.1f}%  over Maia {g:+.1f} points ({bs[15]:+.1f} to {bs[584]:+.1f})')
# Real people's tilt from Maia, as the crowd lane fits it (log-odds added to a near-best move and to a mistake), one number a part of the game.
import math
def fit(v):
    a=b=0.0
    for _ in range(12):
        g0=g1=h00=h11=h01=0
        for _,x,y,z,c,*_ in v:
            p=x*math.exp(a); q=y*math.exp(b); t=p+q+z; p/=t; q/=t
            g0+=(c==0)-p; g1+=(c==1)-q; h00+=p*(1-p); h11+=q*(1-q); h01+=-p*q
        d=h00*h11-h01*h01+1e-9; a+=(h11*g0-h01*g1)/d; b+=(h00*g1-h01*g0)/d
    return a,b
for ph,nm in enumerate(('before ply 20','ply 20 to 27','ply 28 on')):
    v=[r for w in W for r in T[w] if r[0]==ph]; a,b=fit(v)
    bs=[fit([r for w in random.choices(W,k=len(W)) for r in T[w] if r[0]==ph]) for _ in range(200)]
    A=sorted(x[0] for x in bs); M=sorted(x[1] for x in bs)
    print(f'{nm:14s} n {len(v):5d} level {sum(r[5] for r in v)/max(1,len(v)):.0f} ({sum(r[6] for r in v)/max(1,len(v)):+.0f} on the rating)  best {a:+.2f} ({A[5]:+.2f} to {A[194]:+.2f})  mistake {b:+.2f} ({M[5]:+.2f} to {M[194]:+.2f})')
# The same with a slope a 400 points (of s.level: run on the set priced at their own rating, shift.ts -120), by gradient steps.
import numpy as np
def fit2(v):
    x=np.array([[r[1],r[2],r[3]] for r in v]); c=np.array([r[4] for r in v]); d=(np.array([r[5] for r in v])-1500)/400; b=np.zeros(4)
    X=np.stack([np.ones_like(d),d],1)
    for _ in range(25):
        e=np.stack([x[:,0]*np.exp(X@b[:2]),x[:,1]*np.exp(X@b[2:]),x[:,2]],1); p=e/e.sum(1,keepdims=True)
        g=np.concatenate([X.T@((c==0)-p[:,0]),X.T@((c==1)-p[:,1])])
        H=np.block([[X.T@(X*(p[:,0]*(1-p[:,0]))[:,None]),-X.T@(X*(p[:,0]*p[:,1])[:,None])],[-X.T@(X*(p[:,0]*p[:,1])[:,None]),X.T@(X*(p[:,1]*(1-p[:,1]))[:,None])]])
        b=b+np.linalg.solve(H+1e-6*np.eye(4),g)
    return b
for ph,nm in enumerate(('before ply 20','ply 20 to 27','ply 28 on')):
    b=fit2([r for w in W for r in T[w] if r[0]==ph]); bs=[]
    for _ in range(200):
        try: bs.append(fit2([r for w in random.choices(W,k=len(W)) for r in T[w] if r[0]==ph]))
        except Exception: pass
    q=np.quantile(np.array(bs),[.025,.975],axis=0)
    print(f'{nm:14s} best [{b[0]:+.3f}, {b[1]:+.3f}] miss [{b[2]:+.3f}, {b[3]:+.3f}]   ranges '+', '.join(f'{q[0][i]:+.2f} to {q[1][i]:+.2f}' for i in range(4)))
