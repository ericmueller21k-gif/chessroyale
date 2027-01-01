import json,subprocess,collections,random,math,datetime as dt
from concurrent.futures import ThreadPoolExecutor as P
R='repos/ericmueller21k-gif/chessroyale'
def api(u):
    for _ in range(3):
        r=subprocess.run(['gh','api',u],capture_output=True,text=True)
        if r.returncode==0: return json.loads(r.stdout)
    return None
days=[(dt.date(2026,12,21)-dt.timedelta(d)).isoformat() for d in range(30)]
capped=[]
def day(d):
    out=[];p=1
    while p<=10:
        j=api(f'{R}/actions/runs?created={d}&per_page=100&page={p}')
        if j is None: print('FAILED',d,p); break
        out+=j['workflow_runs']
        if len(j['workflow_runs'])<100: break
        p+=1
    if j and j['total_count']>len(out): capped.append((d,j['total_count'],len(out)))
    return out
with P(8) as ex: runs=[r for x in ex.map(day,days) for r in x]
print('runs',len(runs),'capped',capped)
g=collections.defaultdict(list)
for r in runs:
    ev='main' if r['head_branch']=='main' else 'branch'
    g[(r['name'],ev,r['event'],'cancelled' if r['conclusion']=='cancelled' else 'done')].append(r)
random.seed(1); per_day=collections.defaultdict(float); tot=0; rows=[]
def jobs(r):
    m=0;n=0;p=1;ln=collections.Counter()
    while True:
        j=api(f"{R}/actions/runs/{r['id']}/jobs?per_page=100&filter=all&page={p}")
        if j is None: return None
        for k in j['jobs']:
            if k['started_at'] and k['completed_at'] and k.get('runner_name'):
                s=(dt.datetime.fromisoformat(k['completed_at'][:-1])-dt.datetime.fromisoformat(k['started_at'][:-1])).total_seconds()
                if s>0: m+=math.ceil(s/60);n+=1;ln[','.join(k['labels'])]+=math.ceil(s/60)
        if len(j['jobs'])<100: return m,n,ln
        p+=1
labels=collections.Counter()
for k,v in g.items():
    s=random.sample(v,min(25,len(v)))
    with P(8) as ex: res=[x for x in ex.map(jobs,s) if x]
    if not res: continue
    a=sum(x[0] for x in res)/len(res); f=len(v)/len(res)
    for x in res:
        for l,c in x[2].items(): labels[l]+=c*f
    rows.append((a*len(v),k,len(v),a,sum(x[1] for x in res)/len(res))); tot+=a*len(v)
    for r in v: per_day[r['created_at'][:10]]+=a
rows.sort(reverse=True)
print('TOTAL est job-minutes, 30 days',round(tot),'x $0.006 =',round(tot*.006))
for t,k,n,a,j in rows[:22]: print(f'{t:9.0f} min {100*t/tot:5.1f}%  runs={n:5d} avg={a:6.1f} min jobs={j:4.1f}',k)
print('labels',[(l,round(c)) for l,c in labels.most_common()])
print('by day',{d:round(m) for d,m in sorted(per_day.items())})
