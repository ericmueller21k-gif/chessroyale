# Lichess's public account data, 300 accounts a request, 45 s apart; between two of them, one at a time, when a candidate for "back" last played before the month.
import json,subprocess,time,os,datetime
d=json.load(open('cand.json')); top=json.load(open('top.json'))
out=json.load(open('labels.json')) if os.path.exists('labels.json') else {}
hist=json.load(open('history.json')) if os.path.exists('history.json') else {}
back=sorted([x for x in d['back'] if 32<=x[1]<=120],key=lambda x:abs(x[1]-55)); first={x[0]:x[2] for x in back}
a=[k for v,x in top.items() for k in x[:100 if v=='control' else 60]]+[x[0] for x in d['new']]+[x[0] for x in d['gap'] if x[2]-x[4]>=400]+[x[0] for x in d['imp'][:200]]
want=a+[x[0] for x in back]+d['pool'][:3600]
want=[k for k in dict.fromkeys(want) if k not in out]; print(len(want),flush=True)
def save(f,o): json.dump(o,open(f+'.tmp','w')); os.rename(f+'.tmp',f)
def curl(*a,inp=None):
    r=subprocess.run(['curl','-sS','-m','40','-A','research-script','-w','\n%{http_code}',*a],input=inp,capture_output=True,text=True).stdout
    return r.rsplit('\n',1)
gap=45;i=0;next_=0
while i<len(want) or any(k not in hist for k in first if k in out):
    if i<len(want) and time.time()>=next_:
        ids=want[i:i+300]
        body,code=curl('-X','POST','-H','Content-Type: text/plain','--data-binary','@-','https://lichess.org/api/users?profile=false',inp=','.join(ids))
        if code!='200': gap=min(300,gap*2); print('status',code,flush=True); time.sleep(61); continue
        for k in ids: out[k]={'mark':'missing'}
        for u in json.loads(body):
            pf=u.get('perfs') or {}
            out[u['id']]={'mark':'marked' if u.get('tosViolation') else 'closed' if u.get('disabled') or u.get('closed') else 'clean','created':u.get('createdAt'),'title':u.get('title'),
              'perfs':{s:[pf[s].get('rating'),pf[s].get('rd'),pf[s].get('games')] for s in ('bullet','blitz','rapid','classical','puzzle') if s in pf}}
        save('labels.json',out); i+=300; next_=time.time()+gap; print('looked up',i,time.strftime('%T'),flush=True); time.sleep(1.5); continue
    todo=sorted([k for k in first if k not in hist and k in out],key=lambda k:-min(600,max([v[2] or 0 for q,v in (out[k].get('perfs') or {}).items() if q!='puzzle']+[0])))
    k=next((k for k in todo if out[k]['mark']=='clean' and (out[k].get('created') or 9e15)<(first[k]-400*86400)*1000),None)
    for x in todo:
        if x!=k and not (out[x]['mark']=='clean' and (out[x].get('created') or 9e15)<(first[x]-400*86400)*1000): hist[x]=None
    if k is None: time.sleep(1); continue
    body,code=curl('-H','Accept: application/x-ndjson',f'https://lichess.org/api/games/user/{k}?until={first[k]*1000-1000}&max=1&rated=true&moves=false')
    if code!='200': print('history status',code,flush=True); time.sleep(61); continue
    g=json.loads(body.strip().split('\n')[0]) if body.strip() else None
    hist[k]=(first[k]-g['createdAt']/1000)/86400 if g else None
    if len(hist)%10==0: save('history.json',hist); print('history',len([1 for v in hist.values() if v is not None]),'a year or more',len([1 for v in hist.values() if v and v>=365]),time.strftime('%T'),flush=True)
    time.sleep(1.2)
save('history.json',hist); print('done',flush=True)
