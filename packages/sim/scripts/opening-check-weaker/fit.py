# fit.py : half the people set the chances (half A), the other half tests them (B). data/fit.pkl
import json,collections,math,random,pickle
import numpy as np
S=json.load(open('data/set.json')); nS=len(S); B=[1000,1200,1400,1600,1800,2000,2200]; random.seed(1)
def band(r):
    if r>=2200: return 2200
    for n in B[:-1]:
        if abs(r-n)<=50: return n
H=collections.defaultdict(lambda:[0,0]); per=collections.defaultdict(dict)
for l in open('data/v.tsv'):
    f=l.rstrip('\n').split('\t'); i=int(f[0]); ply=int(f[8]); k=0
    for d,x in enumerate(f[9:]):
        m=x.split(':')[1]
        if m in 'xq': break
        if m=='p': continue
        s=(ply+d)%2; b=band(int(f[6+s])); who=f[4+s]
        if b: per[b,who].setdefault((i,k),m=='1')
        k+=1
        if m=='0': break
half=lambda w:int(w[:8],16)%2
for (b,w),v in per.items():
    if half(w)==0:
        for (i,k),ok in v.items(): H[b,i,k][1]+=1; H[b,i,k][0]+=ok
P={}
for b in B:
    for k in range(6):
        a=sum(H[b,i,k][0] for i in range(nS)); n=sum(H[b,i,k][1] for i in range(nS)); base=a/n if n else .5
        for i in range(nS): P[b,i,k]=min(.985,max(.02,(H[b,i,k][0]+20*base)/(H[b,i,k][1]+20)))
sd={}; 
for b in B:
    num=den=0
    for (bb,w),v in per.items():
        if bb!=b or half(w) or len(v)<2: continue
        v=list(v.items()); v=v if len(v)<=10 else random.sample(v,10)
        R=[(i,ok-P[b,i,k],P[b,i,k]*(1-P[b,i,k])) for (i,k),ok in v]
        for x in range(len(R)):
            for y in range(x):
                if R[x][0]!=R[y][0]: num+=R[x][1]*R[y][1]; den+=R[x][2]*R[y][2]
    sd[b]=math.sqrt(max(0,num/den))
print('spread',{b:round(s,2) for b,s in sd.items()}); print('people',collections.Counter(b for b,_ in per))
test={b:[v for (bb,w),v in per.items() if bb==b and half(w) and len({i for i,_ in v})>=3] for b in B}
pickle.dump((nS,B,P,sd,test),open('data/fit.pkl','wb'))
