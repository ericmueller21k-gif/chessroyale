# llr.py mode : sim M | rare | studied | real
import pickle,sys,math,random
import numpy as np
nS,B,P,sd,test=pickle.load(open('data/fit.pkl','rb')); np.random.seed(3); random.seed(3)
GH=np.linspace(-3,3,21); W=np.exp(-GH**2/2); W/=W.sum(); lg=lambda p:np.log(p/(1-p)); sg=lambda x:1/(1+np.exp(-x)); L20=math.log(20)
off={b:0 for b in B}
if len(sys.argv)>2 and sys.argv[2]=='rare':   # openings they nearly never play: from rare.py
    for b,(r,a) in {1000:(.40,.51),1200:(.49,.54),1400:(.54,.58),1600:(.58,.63),1800:(.62,.68),2000:(.68,.74),2200:(.78,.83)}.items(): off[b]=lg(r)-lg(a)
def Lm(b,M): return np.array([[lg(P[b,i,k])+off[b] for k in range(M)] for i in range(nS)])
def sim(b,N,M,studied=0,reps=3000,skill=.95):
    u=np.random.randn(reps)*sd[b]; pos=np.array([np.random.permutation(nS)[:N] for _ in range(reps)]); pr=sg(Lm(b,M)[pos]+u[:,None,None])
    if studied:
        kn=np.array([np.isin(p,np.random.permutation(nS)[:studied]) for p in pos]); pr=np.where(kn[:,:,None],np.maximum(pr,skill),pr)
    return pos,np.random.rand(*pr.shape)<pr
def like(b,pos,ok):
    l=Lm(b,ok.shape[2])[pos]; o=np.stack([np.where(ok,np.log(sg(l+z*sd[b])),np.log(1-sg(l+z*sd[b]))).sum((1,2)) for z in GH],1); m=o.max(1); return m+np.log((np.exp(o-m[:,None])*W).sum(1))
def llr(c,x): return like(c,*x)-like(2200,*x)
mode=sys.argv[1]
if mode.isdigit():
    M=int(mode); print('moves a position',M,sys.argv[2:])
    for c in (1400,1600,1800,2000):
        r=[]
        for N in (3,6,9,12,15,20,30,40):
            a=llr(c,sim(c,N,M)); h=llr(c,sim(2200,N,M)); g=llr(c,sim(2200,N,M)) ; r.append('%d:%.0f/%.1f/%.0f'%(N,100*(a>L20).mean(),100*(h>L20).mean(),100*(g<-L20).mean()))
        print('',c,'caught/honest 2200 wrongly/honest 2200 cleared 20 to 1, % by positions |',' '.join(r))
elif mode=='studied':
    for skill in (.83,.95):
      for s in (0,10,20,40): print('lines studied',s,'right on them %.2f'%skill,*['%d:%.0f'%(N,100*(llr(1400,sim(1400,N,3,s,skill=skill))>L20).mean()) for N in (3,6,9,12,20,30)])
elif mode=='real':    # held-out real people: their own moves in their own games, N different openings, up to 2 own moves each
    def one(b,v):
        o=np.zeros(len(GH))
        for (i,k),ok in v:
            p=sg(lg(P[b,i,k])+GH*sd[b]); o+=np.log(p if ok else 1-p)
        m=o.max(); return m+math.log((np.exp(o-m)*W).sum())
    for N in (3,6,9):
        print('held-out real people,',N,'openings, each person once')
        for b in B:
            r=[]
            for v in test[b]:
                ii=list({i for i,_ in v})
                if len(ii)<N: continue
                ii=set(random.sample(ii,N)); q=[(x,ok) for x,ok in v.items() if x[0] in ii]; r.append([one(c,q)-one(2200,q) for c in (1400,1800)]+[len(q)])
            if len(r)>=20: r=np.array(r); print('  ',b,'people',len(r),'moves each %.1f'%r[:,2].mean(),'looks 20 to 1 like a 1400: %.1f%%, like an 1800: %.1f%%'%tuple(100*(r[:,:2]>L20).mean(0)))
