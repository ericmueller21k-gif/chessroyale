import sys,json,hashlib,glob
nid,start,out,want=sys.argv[1:5]
f=max(glob.glob('/root/.claude/projects/-home-user-chessroyale/0fd2d05b*.jsonl'))
best=None
def walk(o):
    if isinstance(o,str):
        if nid in o and '=====' in o: yield o
    elif isinstance(o,dict):
        for v in o.values(): yield from walk(v)
    elif isinstance(o,list):
        for v in o: yield from walk(v)
import html
for line in open(f):
    if nid not in line: continue
    for t in walk(json.loads(line)):
        i=t.find('id: '+nid); t=t[i:]
        L=t.split('\n'); m=[k for k,l in enumerate(L) if l.strip()=='=====']
        if len(m)<2: continue
        body=L[m[0]+1:m[1]]
        for ind in (4,0):
            b='\n'.join(l[ind:] if l[:ind].strip()=='' else l for l in body)+'\n'
            for x in (b,html.unescape(b)):
                h=hashlib.sha256(x.encode()).hexdigest()
                if h==want: open(out,'w').write(x); print('ok',len(x)); sys.exit()
        print('no match',h)
