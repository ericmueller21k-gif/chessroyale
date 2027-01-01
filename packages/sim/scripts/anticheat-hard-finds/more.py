# more people at 25 games: marked by Lichess since (any reason), and as many unmarked ones, drawn the same way
import pyarrow.parquet as pq, pyarrow as pa, glob, json, random, re, collections, time, urllib.request, hashlib
random.seed(77); fs=sorted(glob.glob('raw/*.parquet'))
def fnv(s):
    h=0x811c9dc5
    for c in s: h=((h^ord(c))*0x01000193)&0xffffffff
    return h
def speed(tc):
    b,c=map(int,tc.split('+')); e=b+40*c
    return 'bullet' if e<180 else 'blitz' if e<480 else 'rapid'
t=open('used.txt').read().strip(); TAG={t[i:i+4] for i in range(0,len(t),4)}; P=json.load(open('people.json')); old={p['name'] for p in P}
by=collections.defaultdict(list)
for fi,f in enumerate(fs):
    T=pq.read_table(f,columns=['White','Black','WhiteElo','BlackElo','TimeControl','we','be']); sp={x:speed(x) for x in T['TimeControl'].unique().to_pylist()}
    for r,(w,b,we,be,tc,ew,eb) in enumerate(zip(*[T[c].to_pylist() for c in T.column_names])):
        s=sp[tc]
        if s=='bullet': continue
        if ew: by[(w.lower(),s)].append((fi,r,0,we))
        if eb: by[(b.lower(),s)].append((fi,r,1,be))
best={}
for (p,s),v in by.items():
    if len(v)>=30 and p not in old and (p not in best or len(v)>len(by[(p,best[p])])): best[p]=s
names=sorted(p for p in best if f"{fnv(p+'#used')>>16:04x}" not in TAG); random.shuffle(names); print(len(names),'people with 30+ evaluated games at one speed')
mk=[];cl=[];gone=0
for a in range(0,9000,300):
    ch=names[a:a+300]
    for _ in range(3):
        try: U={u['id']:u for u in json.load(urllib.request.urlopen(urllib.request.Request('https://lichess.org/api/users',data=','.join(ch).encode(),headers={'User-Agent':'public-data-research','Content-Type':'text/plain'}),timeout=40))}; break
        except Exception as e: print('retry',e); time.sleep(61)
    for p in ch:
        u=U.get(p)
        if u and u.get('title')=='BOT': continue
        if u and u.get('tosViolation'): mk.append(p)
        elif not u or u.get('disabled'): gone+=1
        else: cl.append(p)
    time.sleep(1.2)
print('asked',a+300,'marked',len(mk),'closed',gone,'unmarked',len(cl))
B=lambda p:min(5,max(0,int((sum(x[3] for x in by[(p,best[p])][:30])/30-900)//300)))
cnt=collections.Counter(B(p) for p in mk[:160]); ck=[]
for b_,n in cnt.items(): ck+=[p for p in cl if B(p)==b_][:n]
n0=sum(1 for _ in open('sides.jsonl')); K=len(P); new=[]; lab=[]
for m,ps in ((1,mk[:160]),(0,ck)):
    for p in ps:
        P.append(dict(name=p,speed=best[p],band=B(p),more=1)); lab.append((K,m))
        for g,(fi,r,side,_) in enumerate(by[(p,best[p])][:25]): new.append(dict(k=K,g=g,f=fi,r=r,side=side))
        K+=1
MV=re.compile(r'(\S+?)[?!]* (?:\{ [^}]* \} )*?\{ (?:\[%eval ([^\]]+)\] )?\[%clk (\d+):(\d+):(\d+)'); need=collections.defaultdict(list)
for x in new: need[x['f']].append(x)
for fi,v in need.items():
    sub=pq.read_table(fs[fi],columns=['movetext','WhiteElo','BlackElo','TimeControl','Result']).take(pa.array([x['r'] for x in v])).to_pylist()
    for x,y in zip(v,sub):
        ms=MV.findall(y['movetext']); x.update(san=[m[0] for m in ms],ev=[m[1] for m in ms],clk=[int(m[2])*3600+int(m[3])*60+int(m[4]) for m in ms],elo=[y['WhiteElo'],y['BlackElo']],tc=y['TimeControl'],res=y['Result'])
with open('sides.jsonl','a') as o:
    for i,x in enumerate(new): x['i']=n0+i; x.pop('f'); x.pop('r'); o.write(json.dumps(x)+'\n')
json.dump(P,open('people2.json','w')); json.dump(lab,open('more.json','w')); print(len(new),'sides added from',n0)
