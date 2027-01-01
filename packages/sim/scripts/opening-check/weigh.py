import numpy as np
rng=np.random.default_rng(7);S=lambda x:1/(1+np.exp(-x));z=rng.standard_normal(400000);N=400000;L=np.log(20)
def fit(p,cov):   # logit-normal with this mean and this between-person variance
    lo,hi=0,3
    def mu(sd):
        a,b=-3,9
        for _ in range(40):
            m=(a+b)/2
            if S(m+sd*z[:100000]).mean()<p:a=m
            else:b=m
        return a
    for _ in range(25):
        sd=(lo+hi)/2
        if S(mu(sd)+sd*z[:100000]).var()<cov:lo=sd
        else:hi=sd
    return mu(sd),sd
def crosscorr(f,g,c):
    best=0;a=z[:200000];b=rng.standard_normal(200000)
    for r in np.linspace(0,1,21):
        if np.cov(S(f[0]+f[1]*a),S(g[0]+g[1]*(r*a+np.sqrt(1-r*r)*b)))[0,1]<=c:best=r
    return best
def run(po,px,co,cx,cc,no,nx,ref=None,corr=None):
    f=fit(po,co);g=fit(px,cx);r=crosscorr(f,g,cc) if corr is None else corr
    u=rng.standard_normal(N);v=r*u+np.sqrt(1-r*r)*rng.standard_normal(N)
    return rng.binomial(no,S(f[0]+f[1]*u)),(rng.binomial(nx,S(g[0]+g[1]*v)) if nx else np.zeros(N,int)),r,f[1],g[1]
def llr(a,b,no,nx,po,px,q):return a*np.log(q/po)+(no-a)*np.log((1-q)/(1-po))+b*np.log(q/px)+(nx-b)*np.log((1-q)/(1-px))
C={22:(.976,.887,.00040,.00227,.00063),20:(.962,.850,.00063,.00266,.00149)}
po0,px0=.976,.887
print('weights use a 2200: own .976, other side .887; cheater who never learned the line: 1400 .54, 1800 .62 on both sides, spread .4 in logits (my guess)')
def cheat(q,no,nx):
    s=.4;m=np.log(q/(1-q))*1.03;u=rng.standard_normal(N);p=S(m+s*u);return rng.binomial(no,p),rng.binomial(nx,p) if nx else np.zeros(N,int)
for no,nx in((6,0),(6,6),(3,0),(3,3),(12,12)):
    for q,nm in((.54,1400),(.62,1800)):
        out=[]
        for lab,(po,px,co,cx,cc) in(('2200',C[22]),('2000',C[20]),('2200 cold 95/80',(.95,.80)+C[22][2:]),('2200 cold 90/75',(.90,.75)+C[22][2:])):
            a,b,r,s1,s2=run(po,px,co*(1 if po>.96 else 3),cx,cc*(1 if po>.96 else 2),no,nx);x=llr(a,b,no,nx,po0,px0,q);out.append('%s: wrong %.2f%% cleared %.0f%%'%(lab,100*(x>=L).mean(),100*(x<=-L).mean()))
        a,b=cheat(q,no,nx);x=llr(a,b,no,nx,po0,px0,q);print('own',no,'other',nx,'vs',nm,'| caught %.0f%% |'%(100*(x>=L).mean()),' | '.join(out))
a=run(*C[22],6,6);print('corr',a[2],'sd',a[3],a[4]);A,B=6-a[0],6-a[1]
print('honest 2200, 6 own and 6 other: misses on the other side, mean, by own misses',{k:(round(float(B[A==k].mean()),2),round(100*float((A==k).mean()),1)) for k in(0,1,2)})
# real people: 6 own moves and 2 or 3 other-side moves each, drawn once per person
d=np.loadtxt('sides.tsv',dtype=int)
for band in(22,20):
    e=d[d[:,1]==band];o={};x={}
    for p,_,s,_,r,_ in e:(x if s else o).setdefault(p,[]).append(r)
    for no,nx in((6,0),(6,2),(6,3),(12,3)):
        R=[]
        for p,v in o.items():
            w=x.get(p,[])
            if len(v)>=no and len(w)>=nx:R.append((sum(rng.permutation(v)[:no]),sum(rng.permutation(w)[:nx]) if nx else 0,mix:=p%2))
        R=np.array(R);l=[llr(R[:,0],R[:,1],no,nx,po0,px0,q) for q in(.54,.62)]
        print('real people band',band,'own',no,'other',nx,'people',len(R),'20 to 1 wrongly vs 1400: %d, vs 1800: %d; cleared vs 1400 %.0f%%, vs 1800 %.0f%%; own misses 0/1/2/3+ %s'%((l[0]>=L).sum(),(l[1]>=L).sum(),100*(l[0]<=-L).mean(),100*(l[1]<=-L).mean(),np.bincount(np.minimum(no-R[:,0],3),minlength=4).tolist()))
