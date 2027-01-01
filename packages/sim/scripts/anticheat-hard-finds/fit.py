import json,glob,sys,numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier as G
K=0.00368208; E=lambda c:1/(1+np.exp(-K*np.clip(c,-2000,2000)))
TH=0.03
rows=[];meta=[]
for f in glob.glob('pos-*.jsonl'):
    for l in open(f):
        try: s=json.loads(l)
        except Exception: continue
        if s['k']>=0: meta.append((s['k'],s['g']))
        for p in s['pos']:
            if 'sf' not in p or len(p['sf'])<2: continue
            sf=p['sf']; ev=np.array([E(v[1]) for v in sf]); d=ev[0]-ev; mm=dict(p['top']); ma=np.array([mm.get(v[0],0.0) for v in sf])
            full=len(sf)>=6
            lo=max(0.,E(p['c0'])-E(p['c1'])); top=p['top']
            good=d<=TH
            # moves outside the six: near-best only if the sixth still is
            rows.append((s['k'],s['g'],p['ply'],s['elo'],lo,ma[good].sum(),ma[d<=.015].sum(),ma[d<=.06].sum(),good.sum(),d[1],d[-1],top[0][1],float(top[0][0] in [v[0] for v,g in zip(sf,good) if g]),p['n'],E(p['c0']),ev[0],p['rec'],p['cap'],p['chk'],p['inc'],p['clk'],p['use'],float(p['m']==sf[0][0]),p['pm'],d[2] if len(d)>2 else 1,ma[0],s['opp'],sf[0][2],s['i'],1. if s['tc'] and (lambda a:int(a[0])+40*int(a[1])>=480)(s['tc'].split('+')) else 0.))
R=np.array(rows,'f8'); C={n:i for i,n in enumerate('k g ply elo loss g3 g1 g6 ng d2 d6 mt mtg n ec e rec cap chk inc clk use top1 pm d3 m1 opp depth i rapid'.split())}
c=lambda n:R[:,C[n]]
# features known before the move is played
FE='ply elo g3 g1 g6 ng d2 d3 d6 mt mtg n ec e inc clk m1 depth rapid'.split()
X=np.stack([c(f) for f in FE],1); y=(c('loss')<=TH).astype(int); k=c('k').astype(int)
half=np.where(k>=0,(k*2654435761%2**32)>>31,c('i').astype(int)%2)
p=np.zeros(len(y))
for h in (0,1):
    m=G(max_iter=250,learning_rate=.06,max_leaf_nodes=24,min_samples_leaf=150,l2_regularization=5,random_state=1).fit(X[half!=h],y[half!=h]); p[half==h]=m.predict_proba(X[half==h])[:,1]
np.savez('fit.npz',R=R,p=p,y=y,half=half,cols=np.array(list(C)),meta=np.array(meta))
ll=-(y*np.log(p)+(1-y)*np.log(1-p)).mean(); print(len(y),'positions',len(set(k))-1,'people; found',y.mean().round(3),'logloss',ll.round(4),'base',round(-(y.mean()*np.log(y.mean())+(1-y.mean())*np.log(1-y.mean())),4))
print('calibration: bin, n, expected, seen (heavy analyzers | population)')
for a,b in zip([0,.05,.1,.15,.2,.25,.3,.4,.5,.7,.9],[.05,.1,.15,.2,.25,.3,.4,.5,.7,.9,1]):
    q=(p>=a)&(p<b)&(k>=0); r=(p>=a)&(p<b)&(k<0); print(a,b,q.sum(),p[q].mean().round(3),y[q].mean().round(3),'|',r.sum(),p[r].mean().round(3) if r.any() else '',y[r].mean().round(3) if r.any() else '')
