"""The chance that a person finds a near-best move (within TH of expected score of the small search's best) in each position: fitted on one half of the players, used on the other.
Positions whose sixth move is still near-best are left out: nearly anything goes there, and what lies past the six isn't known."""
import json,glob,sys,os,numpy as np
K=0.00368208; E=lambda c:1/(1+np.exp(-K*np.clip(c,-2000,2000)))
TH=float(os.environ.get('TH',.01)); UP=int(os.environ.get('UP',0))
NAMES='k g ply elo loss g3 g1 g6 ng d2 d3 d6 mt mtg n ec e inc clk m1 depth rapid rec cap chk use top1 pm i found'.split()
def row(s,p,top,elo):
    sf=p['sf']; ev=E(np.array([v[1] for v in sf],'f8')); d=ev[0]-ev; mm=dict(map(tuple,top)); ma=np.array([mm.get(v[0],0.) for v in sf]); good=d<=TH
    a,b=map(int,s['tc'].split('+'))
    return (s['k'],s['g'],p['ply'],elo,max(0.,E(p['c0'])-E(p['c1'])),ma[good].sum(),ma[d<=TH/2].sum(),ma[d<=2*TH].sum(),good.sum(),d[1],d[2] if len(d)>2 else 1,d[-1],top[0][1],float(top[0][0] in [v[0] for v,q in zip(sf,good) if q]),p['n'],E(p['c0']),ev[0],p['inc'],p['clk'],ma[0],sf[0][2],float(a+40*b>=480),p['rec'],p['cap'],p['chk'],p['use'],float(p['m']==sf[0][0]),p['pm'],s['i'],float(p['m'] in [v[0] for v,q in zip(sf,good) if q]))
up={}
if UP:
    for f in glob.glob(f'up{UP}-*.jsonl'):
        for l in open(f):
            try: x=json.loads(l); up[x['i']]=x['up']
            except Exception: pass
rows=[];urow=[];meta=[]
for f in sorted(glob.glob('pos-*.jsonl')):
    for l in open(f):
        try: s=json.loads(l)
        except Exception: continue
        if s['k']>=0: meta.append((s['k'],s['g']))
        for p in s['pos']:
            if len(p.get('sf',()))<2: continue
            z=E(np.array([v[1] for v in p['sf']],'f8'))
            if len(z)>=6 and z[0]-z[-1]<=TH: continue
            rows.append(row(s,p,p['top'],s['elo']))
            if UP: t=up.get(s['i'],{}).get(str(p['ply'])); urow.append(row(s,p,t,min(2600,s['elo']+UP)) if t else (np.nan,)*len(NAMES))
R=np.array(rows,'f8'); C={n:i for i,n in enumerate(NAMES)}; c=lambda n:R[:,C[n]]; lg=lambda v:np.log(v/(1-v))
def feats(Q):
    v=lambda n:Q[:,C[n]]; a=lg(np.clip(v('g3'),.01,.99))
    return np.stack([np.ones(len(Q)),a,a*a/10,np.maximum(a+2,0),lg(np.clip(v('g1'),.005,.995)),lg(np.clip(v('g6'),.01,.995)),np.minimum(v('d2'),.3)*5,v('mt'),v('mtg'),np.log(v('n')/30),np.abs(v('ec')-.5)*2,(v('elo')-1700)/400,a*(v('elo')-1700)/400,v('inc'),v('rapid')],1)
def newton(A,t,l2=3.):
    w=np.zeros(A.shape[1])
    for _ in range(12):
        q=1/(1+np.exp(-A@w)); H=(A*(q*(1-q))[:,None]).T@A+l2*np.eye(len(w)); w+=np.linalg.solve(H,A.T@(t-q)-l2*w)
    return w
SIMPLE='SIMPLE' in os.environ
if SIMPLE:  # what the live check stores of a move: Maia's chance, the gap to the second move, how many are near the best, who is ahead, the level
    def feats(Q):
        v=lambda n:Q[:,C[n]]; a=lg(np.clip(v('g3'),.01,.99)); return np.stack([np.ones(len(Q)),a,a*a/10,np.maximum(a+2,0),np.minimum(v('d2'),.2)*10,v('ng')>=2,(v('ng')-1)/4,np.abs(v('ec')-.5)*2,(v('elo')-1700)/400],1)
X=feats(R); sg=lambda v:1/(1+np.exp(-v))
y=c('found').astype(int); k=c('k').astype(int); half=np.where(k>=0,(k*2654435761%2**32)>>31,c('i').astype(int)%2)
M=set(json.load(open('marked.json')))|{a for a,b in json.load(open('more.json')) if b} if os.path.exists('more.json') else set()
fitok=~np.isin(k,list(M))&(k<245)&(c('g')<int(os.environ.get('GFIT',100))+1900*(k<0));  # (the fresh people, 245 and up, are never fitted on)
p=np.zeros(len(y)); pu=np.full(len(y),np.nan); U=np.array(urow,'f8') if UP else None
for h in (0,1):
    w=newton(X[(half!=h)&fitok],y[(half!=h)&fitok]); q=half==h; p[q]=sg(X[q]@w); print('weights',w.round(2))
    if UP: q&=~np.isnan(U[:,0]); pu[q]=sg(feats(U[q])@w)
q=k>=245
if q.any(): p[q]=sg(X[q]@newton(X[fitok],y[fitok]))
np.savez('fit.npz',R=R,p=p,pu=pu,y=y,half=half,cols=np.array(NAMES),meta=np.array(meta))
L=lambda q:round(float(-(y*np.log(q)+(1-y)*np.log(1-q)).mean()),4)
print(len(y),'positions',len(set(k))-1,'people; found',y.mean().round(3),'logloss',L(p),"raw Maia",L(np.clip(c('g3'),.02,.98)),'base',L(np.full(len(y),y.mean())))
print('calibration: chance, n, expected, seen: the chosen people | anybody || raw Maia chance, n, seen')
g3=c('g3')
for a,b in zip([0,.02,.05,.1,.15,.2,.25,.3,.4,.5,.7,.9],[.02,.05,.1,.15,.2,.25,.3,.4,.5,.7,.9,1.01]):
    q=(p>=a)&(p<b)&(k>=0)&fitok; r=(p>=a)&(p<b)&(k<0); w=(g3>=a)&(g3<b); f=lambda v,s:v[s].mean().round(3) if s.any() else '-'
    print(a,b,q.sum(),f(p,q),f(y,q),'|',r.sum(),f(p,r),f(y,r),'||',w.sum(),f(y,w))
