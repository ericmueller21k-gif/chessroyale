# another engine's move (the full network, 150,000 nodes) in a sample of the judged positions: how often is it in our small search's good set?
import sys,os,json,glob,subprocess,random; ROOT=os.path.abspath(__file__).rsplit('/packages/',1)[0]
import chess, numpy as np
K=0.00368208; E=lambda c:1/(1+np.exp(-K*np.clip(c,-2000,2000)))
random.seed(5); J={}
for f in glob.glob('pos-*.jsonl'):
    for l in open(f):
        try: s=json.loads(l)
        except Exception: continue
        if s['k']<0: J[s['i']]=s
T=[]
for s in J.values():
    for p in s['pos']:
        if len(p.get('sf',()))<2: continue
        ev=E(np.array([v[1] for v in p['sf']],'f8')); d=ev[0]-ev; mm=dict(map(tuple,p['top'])); g=sum(mm.get(v[0],0) for v,q in zip(p['sf'],d) if q<=.03)
        T.append((s['i'],p['ply'],g,p))
lo=[t for t in T if t[2]<.25]; hi=[t for t in T if t[2]>=.25]; random.shuffle(lo); random.shuffle(hi); T=lo[:900]+hi[:500]; random.shuffle(T)
need={}
for t in T: need.setdefault(t[0],{})[t[1]]=t
P=subprocess.Popen(['node',ROOT+'/node_modules/stockfish/bin/stockfish-19-single.js'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1)
w=lambda s:(P.stdin.write(s+'\n'),P.stdin.flush()); w('uci'); w('setoption name Hash value 32'); w('isready')
while 'readyok' not in P.stdout.readline(): pass
O=open('other.jsonl','w')
for m,l in enumerate(open('sides.jsonl')):
    if m not in need: continue
    x=json.loads(l); b=chess.Board()
    for ply,san in enumerate(x['san']):
        if ply in need[m]:
            w('ucinewgame'); w('position fen '+b.fen()); w('go nodes 150000')
            while not (q:=P.stdout.readline()).startswith('bestmove'): pass
            O.write(json.dumps([m,ply,round(need[m][ply][2],4),q.split()[1]])+'\n'); O.flush()
        b.push_san(san)
w('quit')
