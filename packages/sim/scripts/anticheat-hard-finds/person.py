import numpy as np, sys
z=np.load('fit.npz'); R,p,y,half=z['R'],z['p'],z['y'],z['half']; C={n:i for i,n in enumerate(z['cols'])}; c=lambda n:R[:,C[n]]
import json; P=json.load(open('people.json')); CLEAN=set(json.load(open('clean.json'))) if len(sys.argv)>1 else None
k=c('k').astype(int); g=c('g').astype(int); HARD=.25; rng=np.random.default_rng(7)
p=np.clip(p,.004,.996); lo=np.log(p/(1-p)); top1=c('top1')==1
# how often an engine's move counts as found: the local engine's first choice, judged by Lichess's evaluation, where a person played it
bins=np.array([0,.05,.1,.15,.25,.4,.6,.8,1]); b=np.digitize(p,bins)-1
eng=np.array([y[(b==i)&top1].mean() if ((b==i)&top1).sum()>30 else np.nan for i in range(8)]); e=eng[b]
print('engine move counts as found, by chance bin',eng.round(3))
ok=k>=0
if CLEAN is not None: ok&=np.isin(k,list(CLEAN))
idx={i:np.where(ok&(k==i))[0] for i in np.unique(k[ok])}
ng={i:len(set(z['meta'][z['meta'][:,0]==i][:,1])) for i in idx}
sig=lambda x:1/(1+np.exp(-x))
def shift(l,yy,sd=.35):
    d=0.
    for _ in range(8):
        q=sig(l+d); d+=((yy-q).sum()-d/sd**2)/((q*(1-q)).sum()+1/sd**2)
    return d
SH=np.array([.1,.2,.3,.4,.5,.6,.7,.8,.9,1.])
def ev(q,ee,yy):
    r=np.where(yy==1,np.maximum(ee,q)/q,(1-np.maximum(ee,q))/(1-q)); L=np.log(1+SH[:,None]*(r-1)).sum(1); return np.log(np.exp(L-L.max()).mean())+L.max()
BETA=.6
def reads(i,N,yy):
    j=idx[i]; m=g[j]<N; j=j[m]; yy=yy[m]; h=p[j]<=HARD; q=p[j]; O=yy[h].sum(); X=q[h].sum(); V=(q[h]*(1-q[h])).sum()
    d=shift(lo[j][~h],yy[~h]); qh=sig(lo[j][h]+BETA*d); X2=qh.sum(); V2=(qh*(1-qh)).sum()
    return dict(n=h.sum(),O=O,X=X,z=(O-X)/V**.5,X2=X2,z2=(O-X2)/V2**.5,V2=V2,d=d,hard=ev(qh,e[j][h],yy[h]),all=ev(sig(lo[j]+.5*d),e[j],yy))
def plant(i,kind,s,sd):
    r=np.random.default_rng(sd*100003+i); j=idx[i]; yy=y[j].copy(); 
    if kind=='random': w=r.random(len(j))<s
    else:
        w=np.zeros(len(j),bool)
        for G in np.unique(g[j]):
            a=np.where(g[j]==G)[0]; n=int(len(a)*s+r.random()); w[a[np.argsort(p[j][a])[:n]]]=True
    yy[w]=r.random(w.sum())<e[j][w]; return yy
H={i:(i*2654435761%2**32)>>31 for i in idx}
band={i:P[i]['band'] for i in idx}; BN=['<1200','1200-1499','1500-1799','1800-2099','2100-2399','2400+']
print('hard positions a game by band, found/expected:')
for a in range(6):
    I=[i for i in idx if band[i]==a]
    if I: 
        r=[reads(i,100,y[idx[i]]) for i in I]; print(BN[a],len(I),'people',round(sum(x['n'] for x in r)/sum(ng[i] for i in I),2),'a game; found',round(sum(x['O'] for x in r)/sum(x['n'] for x in r),3),'expected',round(sum(x['X'] for x in r)/sum(x['n'] for x in r),3))
for N in (10,25,50,100):
    I=[i for i in idx if ng[i]>=N*.97]
    if len(I)<30: continue
    hon={i:reads(i,N,y[idx[i]]) for i in I}
    ra=np.array([hon[i]['O']/hon[i]['X'] for i in I]); ra2=np.array([hon[i]['O']/hon[i]['X2'] for i in I]); nv=np.mean([hon[i]['V2']/hon[i]['X2']**2 for i in I]); tau2=max(0,ra2.var(ddof=1)-nv)
    print(f'\n== {N} games, {len(I)} honest people: hard {np.mean([hon[i]["n"] for i in I]):.0f}, expected {np.mean([hon[i]["X"] for i in I]):.1f}; found/expected 5% {np.quantile(ra,.05):.2f} median {np.median(ra):.2f} 95% {np.quantile(ra,.95):.2f} 99% {np.quantile(ra,.99):.2f} max {ra.max():.2f}; z sd {np.std([hon[i]["z"] for i in I]):.2f}; level-adjusted z sd {np.std([hon[i]["z2"] for i in I]):.2f}; spread for good {tau2**.5:.3f}, luck {nv**.5:.3f}; corr(d,z) {np.corrcoef([hon[i]["d"] for i in I],[hon[i]["z"] for i in I])[0,1]:.2f}')
    for i in I: hon[i]['t']=(hon[i]['O']-hon[i]['X2'])/(hon[i]['V2']+tau2*hon[i]['X2']**2)**.5
    users={}
    for nm,kd,s in (('20% random','random',.2),('25% random','random',.25),('30% random','random',.3),('40% random','random',.4),('20% hardest','hard',.2)):
        u={}
        for dr in (1,2,3):
            for i in I:
                v=reads(i,N,plant(i,kd,s,dr)); v['t']=(v['O']-v['X2'])/(v['V2']+tau2*v['X2']**2)**.5; u[(i,dr)]=v
        users[nm]=u
        print(f'   {nm}: found/expected median {np.median([v["O"]/v["X"] for v in u.values()]):.2f}, 10% lowest {np.quantile([v["O"]/v["X"] for v in u.values()],.1):.2f}')
    for rd in ('z','z2','t','hard','all'):
        bars=[max(np.quantile([hon[i][rd] for i in I if H[i]!=h],.99),-9) for h in (0,1)]
        fl=sum(hon[i][rd]>bars[H[i]] for i in I)
        print(f'   {rd:5s} bars {bars[0]:.1f},{bars[1]:.1f} honest over {fl}/{len(I)} | '+' | '.join(f'{nm} {100*np.mean([v[rd]>bars[H[q[0]]] for q,v in u.items()]):.0f}%' for nm,u in users.items()))
