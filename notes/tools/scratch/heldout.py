import json,glob,re,sys,os
# every notification body this session has read, by id, out of the session's own transcript
out='/tmp/claude-0/s/881837694579/scratchpad/held'; os.makedirs(out,exist_ok=True)
found={}
def strings(o):
    if isinstance(o,str): yield o
    elif isinstance(o,dict):
        for v in o.values(): yield from strings(v)
    elif isinstance(o,list):
        for v in o: yield from strings(v)
for f in glob.glob('/root/.claude/projects/-home-user-chessroyale/*.jsonl'):
    for line in open(f,errors='ignore'):
        if '--- Notification ' not in line: continue
        try: o=json.loads(line)
        except: continue
        for s in strings(o):
            if '--- Notification ' not in s: continue
            parts=re.split(r'(?m)^--- Notification \d+ of \d+ · id: ',s)
            for p in parts[1:]:
                i=p[:36]
                head,_,body=p.partition('\n')
                body=re.sub(r'\n+\d+ notifications? remain.*$','',body,flags=re.S)
                if 'session' in head or 'Claude' in head:
                    if len(body)>len(found.get(i,('',''))[1]): found[i]=(head,body)
json.dump(found,open(out+'/all.json','w'))
print(len(found))
kw=re.compile(r'message only|by message|not in (?:a|any) file|public repo|never in a file|kept out of|not public|out of the repo',re.I)
for i,(h,b) in found.items():
    m=kw.search(b)
    if m: 
        q=re.search(r'queued at: (\S+)',h); a=max(0,m.start()-90)
        print(i,(q.group(1) if q else '')[:16],len(b),'|',b[a:m.end()+90].replace('\n',' '))
