import json, urllib.request, ssl, os, numpy as np, time
from scipy.stats import rankdata
L=json.load(open('labels.json')); F=json.load(open('features.json'))
fl=[u for u in L if L[u]['tos']]
ctx=ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt'); seen={}
for i in range(0,len(fl),300):
    req=urllib.request.Request('https://lichess.org/api/users',data=','.join(fl[i:i+300]).encode(),headers={'Content-Type':'text/plain','User-Agent':'research-script'})
    for u in json.load(urllib.request.urlopen(req,timeout=60,context=ctx)): seen[u['id']]=u.get('seenAt')
    time.sleep(2)
cut=1569888000000  # Oct 1, 2019
soon={u for u,s in seen.items() if s and s<cut}
print('flagged',len(fl),'last seen before Oct 2019',len(soon))
def auc(x,y):
    ok=~np.isnan(x); x=x[ok]; y=y[ok]; r=rankdata(x); return (r[y].sum()-y.sum()*(y.sum()+1)/2)/(y.sum()*(~y).sum()), int(y.sum())
tos=np.array([r['tos'] for r in F]); s=np.array([r['u'] in soon for r in F]); keep=(~tos)|s; y=s[keep]
def col(k): return np.array([np.nan if r.get(k) is None else r[k] for r in F],float)[keep]
loss=col('loss'); ok=~np.isnan(loss)
print('with evals: flagged-and-gone',int((y&ok).sum()),'clean',int((~y&ok).sum()))
for k,sg in [('loss',-1),('good',1),('rho',-1),('long_minus_short',-1),('long_good',1),('slow_good',1),('cv',-1),('fast',-1),('p10',1),('recap_ratio',1),('recap_slow',1)]:
    x=col(k); a,n=auc(sg*x,y); print(f'{k:18s} AUC {a:.3f} (n {n}) median {np.nanmedian(x[y]):.3f} / {np.nanmedian(x[~y]):.3f}')
def z(k,sg):
    x=col(k); m=np.nanmean(x[~y]); sd=np.nanstd(x[~y]); v=sg*(x-m)/sd; return np.where(np.isnan(v),0,v)
lq=np.nanpercentile(loss[ok],[20,80]); mid=ok&(loss>lq[0])&(loss<lq[1])
combos={'accuracy':[('loss',-1)],'time x quality':[('rho',-1),('long_good',1)],'all timing':[('rho',-1),('long_good',1),('fast',-1),('recap_ratio',1),('cv',-1)],'accuracy + all timing':[('loss',-2.5),('rho',-1),('long_good',1),('fast',-1),('recap_ratio',1),('cv',-1)]}
for name,parts in combos.items():
    sc=sum(abs(sg)*z(k,np.sign(sg)) for k,sg in parts)
    for label,m in [('all',ok),('middling accuracy',mid)]:
        a,n=auc(sc[m],y[m]); c=sc[m&~y]; f=sc[m&y]
        print(f'{name:22s} {label:18s} AUC {a:.3f}; over the clean 99th pct {100*(f>np.percentile(c,99)).mean():.1f}%, 99.5th {100*(f>np.percentile(c,99.5)).mean():.1f}% (n {n})')
