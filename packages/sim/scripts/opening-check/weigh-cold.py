exec(open('weigh.py').read().split("po0,px0=")[0])
def cheat(q,no,nx):
    m=np.log(q/(1-q))*1.03;p=S(m+.4*rng.standard_normal(N));return rng.binomial(no,p),rng.binomial(nx,p) if nx else np.zeros(N,int)
def go(no,nx,w,q):
    out=[]
    for lab,(po,px,k) in(('as in games',(.976,.887,1)),('cold 95/80',(.95,.80,2)),('cold 90/75',(.90,.75,2))):
        a,b,*_=run(po,px,.0004*(1 if k==1 else 3),.00227,.00063*k,no,nx);x=llr(a,b,no,nx,*w,q);out.append('%s wrong %.2f%% cleared %.0f%%'%(lab,100*(x>=L).mean(),100*(x<=-L).mean()))
    a,b=cheat(q,no,nx);x=llr(a,b,no,nx,*w,q);print('weights %s own %d other %d vs %.2f caught %.0f%% |'%(w,no,nx,q,100*(x>=L).mean()),' | '.join(out),flush=True)
for w in((.95,.80),(.90,.75)):
    for no,nx in((6,0),(6,6),(12,12)):
        for q in(.54,.62): go(no,nx,w,q)
