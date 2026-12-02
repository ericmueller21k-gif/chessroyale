import gzip, json, collections, urllib.request, time, os, ssl
games=collections.Counter(); ev=collections.Counter()
for line in gzip.open('sides.jsonl.gz','rt'):
    r=json.loads(line); games[r[0]]+=1; ev[r[0]]+=r[6]
print('sides',sum(games.values()),'users',len(games),'with eval game',sum(1 for u in ev if ev[u]), 'eval sides', sum(ev.values()))
# users with an eval game first (most eval games, then most games), then the busiest others
us=sorted(games, key=lambda u:(-min(ev[u],1), -ev[u], -games[u]))
pick=[u for u in us if ev[u]][:6300]
rest=[u for u in sorted(games,key=lambda u:-games[u]) if not ev[u]][:1500]
pick+=rest
ctx=ssl.create_default_context(cafile=os.environ.get('SSL_CERT_FILE') or '/root/.ccr/ca-bundle.crt')
out={}
for i in range(0,len(pick),300):
    body=','.join(pick[i:i+300]).encode()
    req=urllib.request.Request('https://lichess.org/api/users',data=body,headers={'Content-Type':'text/plain','User-Agent':'research-script'})
    for attempt in range(3):
        try:
            d=json.load(urllib.request.urlopen(req,timeout=60,context=ctx)); break
        except Exception as e:
            print('err',e); time.sleep(30); d=[]
    for u in d: out[u['id']]={'tos':bool(u.get('tosViolation')),'dis':bool(u.get('disabled'))}
    time.sleep(1.5)
json.dump(out,open('labels.json','w'))
print('labeled',len(out),'tos',sum(v['tos'] for v in out.values()),'closed',sum(v['dis'] for v in out.values()))
