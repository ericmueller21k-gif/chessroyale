# how often a person goes into the opening: known-move share on their first visit, people with 30+ games of that color, each opening counted the same
import collections
g=dict(l.rstrip('\n').split('\t') for l in open('data/ngames.tsv')); B=[1000,1200,1400,1600,1800,2000,2200]
def band(r):
    if r>=2200: return 2200
    for n in B[:-1]:
        if abs(r-n)<=50: return n
vis=collections.Counter(); rec={}
for l in open('data/v.tsv'):
    f=l.rstrip('\n').split('\t'); ply=int(f[8])
    for s in (0,1):
        k=f[4+s]+'wb'[s]
        if k not in g: continue
        key=(k,f[0]); vis[key]+=1
        if key in rec: continue
        d=(s-ply)%2
        if len(f)>9+d:
            a=[x.split(':')[1] for x in f[9:10+d]]
            if a[d] in '01' and (d==0 or a[0] in '1p'): rec[key]=(band(int(f[6+s])),int(a[d]),'chose' if (ply-1)%2==s else 'met')
t=collections.defaultdict(lambda:collections.defaultdict(lambda:[0,0]))
for key,(b,ok,ch) in rec.items():
    if not b: continue
    q=vis[key]/int(g[key[0]]); u='nearly never (under 3% of games)' if q<.03 else 'now and then (3-10%)' if q<.1 else 'often (over 10%)'
    for kk in ((b,u),(b,ch)): z=t[kk][key[1]]; z[0]+=ok; z[1]+=1
for u in ('nearly never (under 3% of games)','now and then (3-10%)','often (over 10%)','chose','met'):
    print(u); 
    for b in B:
        v=[(a/n,n) for a,n in t[b,u].values() if n>=10]
        if v: print('  ',b,'%.0f%%'%(100*sum(x for x,_ in v)/len(v)),'openings',len(v),'people',sum(n for _,n in v))
