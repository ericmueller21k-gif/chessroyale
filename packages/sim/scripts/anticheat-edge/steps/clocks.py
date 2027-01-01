# The same games with clocks in hundredths of a second, for the people of each kind: one request at a time, generic client name.
import json,subprocess,time,os,glob
S=os.environ['EDGE_DIR']+'/'
ch=json.load(open(S+'chosen.json')); lab=json.load(open(S+'labels.json')); top=json.load(open(S+'top.json'))
who={}
for c in ch: who.setdefault(c['kind'],[]).append((c['k'],c['games'][0]['speed'],c['games'][0]['ts'],c['games'][-1]['ts']))
have={c['k'] for c in ch}; more={}
for kind in ('premove','mouse-slow','very slow','very fast','control'):
    for k in [k for k in top[kind] if k not in have and lab.get(k,{}).get('mark')=='clean'][:60 if kind=='control' else 35]: more[k]=kind
for f in glob.glob(S+'feat/people-*.jsonl'):
    for l in open(f):
        k=l[6:l.index('"',6)]
        if k in more:
            g=json.loads(l)['games']; n={}
            for x in g: n[x['speed']]=n.get(x['speed'],0)+1
            sp=max(n,key=n.get); m=[x for x in g if x['speed']==sp][:30]
            who[more[k]].append((k,sp,m[0]['ts'],m[-1]['ts']))
order=[(kind,*who[kind][i]) for i in range(max(map(len,who.values()))) for kind in who if i<len(who[kind])]
done=set()
if os.path.exists(S+'clocks.jsonl'):
    for l in open(S+'clocks.jsonl'): done.add(json.loads(l)['k'])
print(len(order),flush=True); t0=time.time()
with open(S+'clocks.jsonl','a') as out:
    for i,(kind,k,sp,a,b) in enumerate(order):
        if k in done: continue
        r=subprocess.run(['curl','-sS','-m','90','-A','research-script','-H','Accept: application/x-ndjson','-w','\n%{http_code}',f'https://lichess.org/api/games/user/{k}?since={a*1000-1000}&until={b*1000+1000}&max=45&rated=true&perfType={sp}&clocks=true&moves=true'],capture_output=True,text=True).stdout
        body,code=r.rsplit('\n',1)
        if code!='200': print('status',code,flush=True); time.sleep(61); continue
        g=[]
        for l in body.split('\n'):
            if not l.strip(): continue
            x=json.loads(l)
            if x.get('variant')!='standard' or 'clocks' not in x: continue
            me='white' if (x['players']['white'].get('user') or {}).get('id')==k else 'black'
            g.append({'at':x['createdAt'],'side':0 if me=='white' else 1,'san':x['moves'],'clk':x['clocks'],'base':x['clock']['initial'],'inc':x['clock']['increment'],'r':x['players'][me].get('rating')})
        out.write(json.dumps({'k':k,'kind':kind,'sp':sp,'games':g})+'\n'); out.flush()
        if i%20==0: print(i,round(time.time()-t0),flush=True)
        time.sleep(1)
print('done',flush=True)
