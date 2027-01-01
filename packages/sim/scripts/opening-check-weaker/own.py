# own.py own.tsv : what people do in positions they have met before, by level. One row per person and position (their last visit).
import sys,collections,random
import numpy as np
B=[1000,1200,1400,1600,1800,2000,2100,2200]
def band(r):
    if r>=2200: return 2200
    if r>2050: return 2100
    for n in B[:6]:
        if abs(r-n)<=50: return n
bk=lambda r:3 if 3<=r<5 else 5 if 5<=r<10 else 10 if r>=10 else None
N=collections.defaultdict(lambda:np.zeros(4)); T=collections.defaultdict(list); first=collections.defaultdict(lambda:[0,0]); per=collections.defaultdict(list)
for l in open(sys.argv[1]):
    e,w,ply,sp,pr,r,gap,cold,own,kn,sec,p=l.rstrip('\n').split('\t'); b=band(int(e)); 
    if not b: continue
    pr=int(pr);r=int(r);kn=int(kn);own=int(own);ply=int(ply)
    if pr==0: first[b][0]+=kn; first[b][1]+=1; continue
    k=bk(r)
    if not k or r<.5*pr: continue          # a line they have played right at least 3 times, and mostly right
    c=0 if own&1 and kn else 1 if kn else 2 if own&1 else 3   # their own known move / another known move / their own, not known / neither
    g='same day' if int(gap)==0 else '8 days or more' if int(gap)>=8 else 'next day'
    for key in ((b,k,'all'),(b,k,g),(b,k,'new order' if int(cold) else 'same order'),(b,'any','half-move 6-10' if ply<10 else '11-20'),(b,'any','all'),(b,'any',g),(b,'any','new order' if int(cold) else 'same order')): N[key][c]+=1
    if int(sec)>=0: T[b,sp,int(cold)].append(int(sec))
    per[b,w].append((k,c))
print('first time seen: known move',*['%d: %.0f%% (%d)'%(b,100*first[b][0]/first[b][1],first[b][1]) for b in B])
print('level, times played right | split | their own known move, another known move, their own but not known, NEITHER | n')
for k in (3,5,10,'any'):
    for s in (('all','same day','8 days or more','new order') if k!='any' else ('all','half-move 6-10','11-20','same day','8 days or more','same order','new order')):
        for b in B:
            n=N[b,k,s]; t=n.sum()
            if t>=30: print(b,k,s,'| %.1f%% %.1f%% %.1f%% | %.1f%% | %d'%(*(100*n/t),t))
print('seconds (half / 90% / 95%)')
for b in B:
    for s in 'br': print(b,s,*['%s %s'%(('usual','new order')[c],[sorted(T[b,s,c])[int(len(T[b,s,c])*q)] for q in (.5,.9,.95)]) for c in (0,1) if len(T[b,s,c])>30])
# three different own positions per person: how many missed (neither own nor known)
random.seed(2)
for b in B:
    o=collections.Counter()
    for (bb,w),v in per.items():
        if bb==b and len(v)>=3: o[sum(c==3 for _,c in random.sample(v,3))]+=1
    t=sum(o.values())
    if t: print(b,'of 3 own positions (people with 3 or more: %d), missed 0/1/2/3:'%t,*['%.1f%%'%(100*o[i]/t) for i in range(4)])
