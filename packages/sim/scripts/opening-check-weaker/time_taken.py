# time.py : share of known moves played within T seconds (real games, over 30 s left isn't checked), first counted move of a popular position
import collections
def band(r): return 2200 if r>=2200 else 2000 if r>=1950 and r<=2050 else 1400 if 1350<=r<=1450 else 0
T=collections.defaultdict(list); seen=set()
for l in open('data/v.tsv'):
    f=l.rstrip('\n').split('\t'); ply=int(f[8])
    for d,x in enumerate(f[9:11]):
        m=x.split(':'); s=(ply+d)%2; b=band(int(f[6+s]))
        if m[1]!='1': 
            if m[1]!='p': break
            continue
        if b and ply+d>=4 and (f[4+s],f[0],d) not in seen: seen.add((f[4+s],f[0],d)); T['popular',b,f[1]].append(int(m[2]))
for l in open('data/own.tsv'):
    e,w,ply,sp,pr,r,gap,cold,own,kn,sec,p=l.split('\t'); b=band(int(e))
    if b and int(r)>=3 and kn=='1': T['own, new order' if cold=='1' else 'own',b,sp].append(int(sec))
for k in sorted(T,key=str): print(k,len(T[k]),*['%ds %.1f%%'%(t,100*sum(x<=t for x in T[k])/len(T[k])) for t in (2,3,4,5,6,8,10)])
