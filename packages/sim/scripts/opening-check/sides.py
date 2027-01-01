import numpy as np,sys
d=np.loadtxt('sides.tsv',dtype=int);rng=np.random.default_rng(5)
# columns: person, band, side, times seen, right, in the table
def pairs(x,y,same):
    # covariance of residuals within a person (all pairs); x,y dicts person->list of residuals
    n=s=0
    for p,a in x.items():
        b=y.get(p)
        if b is None: continue
        a=np.array(a);b=np.array(b)
        if same:
            k=len(a)
            if k<2: continue
            s+=(a.sum()**2-(a**2).sum());n+=k*(k-1)
        else: s+=a.sum()*b.sum();n+=len(a)*len(b)
    return s/max(n,1),n
for band in (22,20):
    e=d[d[:,1]==band];print('\n== band',band,'people',len(set(e[:,0])))
    for side in (0,1):
        for lo,hi in((3,4),(5,9),(10,999),(3,999)):
            q=e[(e[:,2]==side)&(e[:,3]>=lo)&(e[:,3]<=hi)];pp=len(set(q[:,0]))
            m=q[:,4].mean();# clustered standard error
            u,inv=np.unique(q[:,0],return_inverse=True);r=np.bincount(inv,q[:,4]-m);se=np.sqrt((r**2).sum())/len(q)
            print('side',['own','other'][side],lo,hi,'n',len(q),'people',pp,'right %.1f%% +- %.1f'%(100*m,196*se))
    res={}
    for side in (0,1):
        q=e[e[:,2]==side];b=np.digitize(q[:,3],[5,10]);rate=np.array([q[b==i,4].mean() for i in range(3)]);rr=q[:,4]-rate[b];x={}
        for p,v in zip(q[:,0],rr): x.setdefault(p,[]).append(v)
        res[side]=x
    ps=sorted(set(res[0])|set(res[1]))
    def cov(ids=None):
        if ids is None:return pairs(res[0],res[0],1)[0],pairs(res[1],res[1],1)[0],pairs(res[0],res[1],0)[0]
    c=cov();print('pairs own,other,cross',pairs(res[0],res[0],1)[1],pairs(res[1],res[1],1)[1],pairs(res[0],res[1],0)[1]);print('covariance own %.5f other %.5f cross %.5f'%c)
    # bootstrap over people
    def part(x,y,same):
        o=np.zeros((len(ps),2))
        for i,p in enumerate(ps):
            a=x.get(p);b=y.get(p)
            if a is None or b is None: continue
            a=np.array(a);b=np.array(b)
            o[i]=(a.sum()**2-(a**2).sum(),len(a)*(len(a)-1)) if same else (a.sum()*b.sum(),len(a)*len(b))
        return o
    P=[part(res[0],res[0],1),part(res[1],res[1],1),part(res[0],res[1],0)];B=[]
    for _ in range(400):
        w=rng.integers(0,len(ps),len(ps));B.append([a[w,0].sum()/max(a[w,1].sum(),1) for a in P])
    B=np.array(B);print('95% ranges',np.round(np.percentile(B,[2.5,97.5],axis=0).T,5).tolist())
    # raw spread: people with 4+ other-side moves
    q=e[e[:,2]==1];u,c2=np.unique(q[:,0],return_counts=True);g=u[c2>=4];
    if len(g):
        r=[(q[q[:,0]==p,4].sum(),(q[:,0]==p).sum()) for p in g];p0=q[:,4].mean();miss=np.array([b-a for a,b in r]);N=np.array([b for a,b in r]);sim=np.array([np.bincount(np.minimum(rng.binomial(N,1-p0),5),minlength=6) for _ in range(500)]).mean(0)
        print('people with 4+ other-side moves',len(g),'misses 0..5+',np.bincount(np.minimum(miss,5),minlength=6).tolist(),'if everybody were alike',np.round(sim,1).tolist())
    # does a person who missed an own move miss the other side more?
    o0={p:min(v)<-.5 for p,v in res[0].items()};a=[v for p,v in zip(q[:,0],q[:,4]) if p in o0 and o0[p]];b=[v for p,v in zip(q[:,0],q[:,4]) if p in o0 and not o0[p]]
    print('other side right: people who missed an own move %.1f%% (%d), people who missed none %.1f%% (%d)'%(100*np.mean(a),len(a),100*np.mean(b),len(b)))
