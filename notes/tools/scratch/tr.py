import json,glob,os
ev=[]
for f in sorted(glob.glob('tr/*.trace')):
    n=os.path.basename(f)
    for l in open(f,errors='replace'):
        try:e=json.loads(l)
        except: continue
        t=e.get('type')
        if t=='before': ev.append((e.get('startTime',0),n,'DO',(e.get('title') or e.get('method',''))+' '+json.dumps(e.get('params',{}))[:140]))
        elif t=='console': ev.append((e.get('time',0),n,'LOG',e.get('messageType','')+' '+e.get('text','')[:260]))
        elif t=='event' : ev.append((e.get('time',0),n,'EV',json.dumps(e)[:200]))
for f in sorted(glob.glob('tr/*.network')):
    n=os.path.basename(f)
    for l in open(f,errors='replace'):
        e=json.loads(l).get('snapshot',{})
        u=e.get('request',{}).get('url','')
        ev.append((e.get('_monotonicTime',0),n,'NET',f"{e.get('request',{}).get('method')} {u[:110]} -> {e.get('response',{}).get('status')} {round(e.get('time',0))}ms"))
ev.sort(key=lambda x:x[0])
b=ev[0][0]
for t,n,k,s in ev: print(round(t-b),n[:14],k,s)
