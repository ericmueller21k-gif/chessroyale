import json,chess,chess.engine,sys,concurrent.futures as cf
S=json.load(open('data/set.json')); jobs=[(s['name'],k,v,s['ply'][k]) for s in S for k,v in s['known'].items() if k not in s['plain']]
def run(ch):
    e=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); o=[]
    for n,k,v,p in ch:
        b=chess.Board(k+' 0 1'); r=e.analyse(b,chess.engine.Limit(time=.25),multipv=3); o.append((p,[b.san(x['pv'][0]).rstrip('+#') in [m.rstrip('+#') for m in v] for x in r]))
    e.quit(); return o
import random; random.seed(1); random.shuffle(jobs); jobs=jobs[:560]
with cf.ThreadPoolExecutor(3) as ex: o=sum(ex.map(run,[jobs[i::3] for i in range(3)]),[])
for P in ([0],[1],[2],[3],[4],[5],range(6)):
    q=[x for p,x in o if p in P]; print(P,len(q),'engine first choice is a known move: %.0f%%'%(100*sum(x[0] for x in q)/len(q)))
