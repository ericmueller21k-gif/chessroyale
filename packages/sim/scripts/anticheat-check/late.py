# Checker: do today's people play the judge's best more than Maia at their level says, and does that grow late in the game? By person, resampled.
import json,glob,random,collections
B=__import__('sys').argv[1]
S={}
for l in open(B+'sides.jsonl'):
    s=json.loads(l); S[s['key'],s['g']]=s
ids={}; D=collections.defaultdict(list); n=0
cut=[(0,16,'moves 1-8'),(16,28,'9-14'),(28,44,'15-22'),(44,400,'23 on')]
for f in glob.glob(B+'judged-*.jsonl'):
    for l in open(f):
        try: o=json.loads(l)
        except Exception: continue
        s=S.get((o['key'],o['g']))
        if not s: continue
        n+=1; w=ids.setdefault(o['key'],len(ids))
        for j in o['plies']:
            if not j.get('m') or not j.get('maia') or not j.get('scores'): continue
            e=sorted(j['scores'],key=lambda x:-x[1]); 
            if not .03<e[0][1]<.97: continue
            ma=dict(map(tuple,j['maia'])); mv=s['moves'][j['ply']]
            b=next(c[2] for c in cut if c[0]<=j['ply']<c[1])
            good=[x[0] for x in e if e[0][1]-x[1]<=.01]
            D[w].append((b,mv==e[0][0],ma.get(e[0][0],0),mv in good,sum(ma.get(x,0) for x in good)))
print(len(D),'people',n,'sides')
def gap(ws,b,i):
    v=[r for w in ws for r in D[w] if r[0]==b]; return 100*sum(r[i]-r[i+1] for r in v)/max(1,len(v)),len(v),100*sum(r[i] for r in v)/max(1,len(v))
random.seed(5); W=list(D)
for i,nm in ((1,"the judge's best"),(3,'within 1 point of it')):
    for c in cut:
        g,k,a=gap(W,c[2],i); bs=sorted(gap(random.choices(W,k=len(W)),c[2],i)[0] for _ in range(600))
        print(f'{nm:22s} {c[2]:10s} n {k:5d} played {a:.1f}%  over Maia {g:+.1f} points ({bs[15]:+.1f} to {bs[584]:+.1f})')
