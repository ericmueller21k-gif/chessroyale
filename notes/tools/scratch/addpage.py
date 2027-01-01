# usage: addpage.py <notification id> <start text> <end text or -> <file>
import json,re,html,sys
nid,a,b,out=sys.argv[1:5]; c=[]
def walk(x,o):
    if isinstance(x,str): o.append(x)
    elif isinstance(x,dict): [walk(v,o) for v in x.values()]
    elif isinstance(x,list): [walk(v,o) for v in x]
for l in open('/root/.claude/projects/-home-user-chessroyale/0fd2d05b-472d-50ac-b843-bc2915ad84e0.jsonl'):
    if nid in l:
        o=[]; walk(json.loads(l),o); c+=[s for s in o if a in s and '</cross-session-message>' in s and re.search(r'Notification \d+ of', s)]
t=c[0]; k=t.index('id: '+nid); i=t.index(a,k); j=t.index('</cross-session-message>' if b=='-' else b,i)
open(out,'w').write(html.unescape('\n'.join(re.sub(r'^ {4}','',l) for l in t[i:j].rstrip().split('\n')))+'\n')
