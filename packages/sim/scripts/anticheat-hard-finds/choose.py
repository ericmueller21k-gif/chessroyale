import pyarrow.parquet as pq, pyarrow as pa, glob, re, json, random, sys, collections, hashlib
random.seed(20270101)
fs=sorted(glob.glob('raw/*.parquet')); print(len(fs),'files')
def speed(tc):
    b,c=map(int,tc.split('+')); e=b+40*c
    return 'bullet' if e<180 else 'blitz' if e<480 else 'rapid'
cols=['Site','White','Black','WhiteElo','BlackElo','UTCDate','UTCTime','TimeControl','we','be','WhiteTitle','BlackTitle']
by=collections.defaultdict(list); pop=[]; n=0; title={}
for fi,f in enumerate(fs):
    T=pq.read_table(f,columns=cols); sp={x:speed(x) for x in T['TimeControl'].unique().to_pylist()}
    for r,(w,b,we,be,d,t,tc,ew,eb,tw,tb) in enumerate(zip(*[T[c].to_pylist() for c in cols[1:]])):
        n+=1; s=sp[tc]
        if s=='bullet': continue
        at=f'{d} {t}'
        if ew and we: by[(w.lower(),s)].append((at,fi,r,0,we))
        if eb and be: by[(b.lower(),s)].append((at,fi,r,1,be))
        if random.random()<0.002: pop.append((fi,r,0 if random.random()<.5 else 1,we,be,w.lower(),b.lower()))
print(n,'evaluated games;',len(by),'player-speeds')
for k in (25,50,100,150): print(k,'+ games:',sum(len(v)>=k for v in by.values()))
bands=[(600,1200),(1200,1500),(1500,1800),(1800,2100),(2100,2400),(2400,4000)]
cand=collections.defaultdict(list); best={}
for (p,s),v in by.items():
    if len(v)>=100 and (p not in best or len(v)>len(by[(p,best[p])])): best[p]=s
for p,s in sorted(best.items()):
    v=sorted(by[(p,s)])[:100]; m=sum(x[4] for x in v)/100
    for i,(a,b) in enumerate(bands):
        if a<=m<b: cand[i].append((p,s,v))
print('100+ by band',{bands[i]:len(c) for i,c in sorted(cand.items())})
pick=[]
for i in range(6):
    c=cand[i]; random.shuffle(c); pick+= [(i,)+x for x in c[:45 if i<5 else 20]]
random.shuffle(pick)
names=set(p[1] for p in pick)
sides=[]; 
for k,(i,p,s,v) in enumerate(pick):
    for g,(at,fi,r,side,elo) in enumerate(v): sides.append(dict(k=k,g=g,f=fi,r=r,side=side))
random.shuffle(pop); q=0
for (fi,r,side,we,be,w,b) in pop:
    nm=b if side else w
    if nm in names or q>=2000: continue
    sides.append(dict(k=-1,g=q,f=fi,r=r,side=side)); q+=1
# moves
need=collections.defaultdict(list)
for x in sides: need[x['f']].append(x)
MV=re.compile(r'(\S+?)[?!]* (?:\{ [^}]* \} )*?\{ (?:\[%eval ([^\]]+)\] )?\[%clk (\d+):(\d+):(\d+)')
for fi,v in need.items():
    T=pq.read_table(fs[fi],columns=['movetext','WhiteElo','BlackElo','TimeControl','Result'])
    sub=T.take(pa.array([x['r'] for x in v])).to_pylist()
    for x,y in zip(v,sub):
        ms=MV.findall(y['movetext']); x['san']=[m[0] for m in ms]; x['ev']=[m[1] for m in ms]; x['clk']=[int(m[2])*3600+int(m[3])*60+int(m[4]) for m in ms]
        x['elo']=[y['WhiteElo'],y['BlackElo']]; x['tc']=y['TimeControl']; x['res']=y['Result']
def order(x):
    if x['k']<0: return (0 if x['g']<800 else 2 if x['g']<1400 else 4, random.random())
    return (1 if x['g']<25 else 3 if x['g']<50 else 5 if x['g']<75 else 6, x['g']//5, random.random())
sides.sort(key=order)
for i,x in enumerate(sides): x['i']=i; x.pop('f'); x.pop('r')
json.dump([dict(name=p,speed=s,band=i) for i,p,s,v in pick],open('people.json','w'))
with open('sides.jsonl','w') as o:
    for x in sides: o.write(json.dumps(x)+'\n')
print(len(pick),'people',len(sides),'sides')
