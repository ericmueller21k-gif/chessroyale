import gzip, json, collections, numpy as np
from scipy.stats import spearmanr, rankdata
L=json.load(open('labels.json'))
T=collections.defaultdict(list); E=collections.defaultdict(list); R=collections.defaultdict(list); SC=collections.defaultdict(list)
for line in gzip.open('sides.jsonl.gz','rt'):
    r=json.loads(line)
    if r[0] not in L: continue
    u=r[0]; R[u].append(r[1]); SC[u].append((r[3], r[1], r[2]))
    for t,loss,recap,cb in r[7]:
        if t<0 or t>180: continue
        T[u].append((t,recap,cb))
        if loss is not None: E[u].append((t,max(0,min(60,loss)),cb,recap))
def auc(x,y):
    x=np.asarray(x,float); y=np.asarray(y,bool); ok=~np.isnan(x); x=x[ok]; y=y[ok]
    if y.sum()<5 or (~y).sum()<5: return float('nan'), int(y.sum())
    r=rankdata(x); return (r[y].sum()-y.sum()*(y.sum()+1)/2)/(y.sum()*(~y).sum()), int(y.sum())
rows=[]
for u in L:
    t=np.array(T[u],float) if T[u] else np.zeros((0,3))
    f={'u':u,'tos':L[u]['tos'],'rating':np.mean(R[u]) if R[u] else np.nan}
    calm=t[t[:,2]>=20] if len(t) else t
    if len(calm)>=60:
        tt=calm[:,0]; f['cv']=tt.std()/tt.mean(); f['fast']=(tt<=1).mean(); f['p10']=np.percentile(tt,10); f['med']=np.median(tt)
        rc=calm[calm[:,1]==1][:,0]
        if len(rc)>=6: f['recap_ratio']=np.median(rc)/max(1,np.median(tt)); f['recap_slow']=(rc>=4).mean()
    e=np.array(E[u],float) if E[u] else np.zeros((0,4))
    ec=e[e[:,2]>=20] if len(e) else e
    if len(ec)>=30:
        f['loss']=ec[:,1].mean(); f['good']=(ec[:,1]<=2).mean()
        f['rho']=spearmanr(ec[:,0],ec[:,1])[0]
        hi=ec[ec[:,0]>=np.percentile(ec[:,0],75)]; lo=ec[ec[:,0]<=np.median(ec[:,0])]
        f['long_minus_short']=hi[:,1].mean()-lo[:,1].mean()
        f['long_good']=(hi[:,1]<=2).mean()-(lo[:,1]<=2).mean()
        sl=ec[ec[:,0]>=8]
        if len(sl)>=8: f['slow_good']=(sl[:,1]<=2).mean()
    lowc=e[e[:,2]<20] if len(e) else e
    if len(lowc)>=10 and len(ec)>=30: f['pressure_drop']=lowc[:,1].mean()-ec[:,1].mean()
    rows.append(f)
y=np.array([r['tos'] for r in rows])
print('users',len(rows),'flagged',y.sum())
feats=['rating','loss','good','cv','fast','p10','med','recap_ratio','recap_slow','rho','long_minus_short','long_good','slow_good','pressure_drop']
def col(k): return np.array([r.get(k,np.nan) for r in rows],float)
print('\nAUC of each feature alone (0.5: tells nothing; flagged higher > 0.5), flagged n with the feature, medians flagged / clean')
for k in feats:
    x=col(k); a,n=auc(x,y); print(f'{k:18s} AUC {a:.3f}  n_flagged {n:4d}  median {np.nanmedian(x[y]):.3f} / {np.nanmedian(x[~y]):.3f}')
# within accuracy-and-rating strata: does timing add to accuracy?
loss=col('loss'); rat=col('rating')
ok=~np.isnan(loss)
print('\nWithin strata of the same accuracy (loss fifths) and rating (thirds), mean AUC weighted by flagged count:')
lq=np.nanpercentile(loss[ok],[20,40,60,80]); rq=np.nanpercentile(rat[ok],[33,67])
lb=np.digitize(loss,lq); rb=np.digitize(rat,rq)
for k in ['cv','fast','p10','recap_ratio','recap_slow','rho','long_minus_short','long_good','slow_good','pressure_drop']:
    x=col(k); tot=0; w=0
    for a in range(5):
        for b in range(3):
            m=ok&(lb==a)&(rb==b); au,n=auc(x[m],y[m])
            if not np.isnan(au): tot+=au*n; w+=n
    print(f'{k:18s} {tot/max(1,w):.3f} (flagged in strata {w})')
# middling accuracy only (the middle three fifths): the part-timer-like region
mid=ok&(lb>=1)&(lb<=3)
print('\nMiddling accuracy only (middle three fifths of loss): users',mid.sum(),'flagged',(y&mid).sum())
for k in ['loss','rho','long_minus_short','long_good','slow_good','cv','fast','recap_ratio','recap_slow']:
    x=col(k); a,n=auc(x[mid],y[mid]); print(f'{k:18s} AUC {a:.3f} n {n}')
# combined timing score: mean of z-scores oriented by sign, catch at 1% and 5% of clean
def z(k,sign):
    x=col(k); m=np.nanmean(x[~y]); s=np.nanstd(x[~y]); v=sign*(x-m)/s; return np.where(np.isnan(v),0,v)
for name,parts in [('time x quality',[('rho',-1),('long_good',1)]),('timing only',[('fast',-1),('recap_ratio',1),('cv',-1)]),('all timing',[('rho',-1),('long_good',1),('fast',-1),('recap_ratio',1),('cv',-1)])]:
    s=sum(z(k,sg) for k,sg in parts)
    for label,m in [('all',ok),('middling accuracy',mid)]:
        a,n=auc(s[m],y[m]); c=s[m&~y]; fl=s[m&y]
        print(f'{name:15s} {label:18s} AUC {a:.3f}; flagged over the clean 99th pct: {100*(fl>np.percentile(c,99)).mean():.1f}%, over the 95th: {100*(fl>np.percentile(c,95)).mean():.1f}% (n {n})')
a,n=auc(-loss[ok],y[ok]); c=-loss[ok&~y]; fl=-loss[ok&y]
print(f'accuracy alone  all                AUC {a:.3f}; over clean 99th: {100*(fl>np.percentile(c,99)).mean():.1f}%, 95th: {100*(fl>np.percentile(c,95)).mean():.1f}%')
json.dump([{k:(None if isinstance(v,float) and np.isnan(v) else (bool(v) if isinstance(v,(bool,np.bool_)) else (float(v) if not isinstance(v,str) else v))) for k,v in r.items()} for r in rows],open('features.json','w'))
