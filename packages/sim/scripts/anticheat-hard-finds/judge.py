import sys,time,json,subprocess,os; ROOT=os.path.abspath(__file__).rsplit('/packages/',1)[0]
import chess, numpy as np, onnxruntime as ort
slot,slots=int(sys.argv[1]),int(sys.argv[2]); LIM=int(sys.argv[3]) if len(sys.argv)>3 else 10**9
NODES=20000
so=ort.SessionOptions(); so.intra_op_num_threads=1; so.inter_op_num_threads=1
S=ort.InferenceSession(ROOT+'/packages/maia-worker/model/maia3-23m-int8.onnx',so,providers=['CPUExecutionProvider'])
P=subprocess.Popen(['node',ROOT+'/node_modules/stockfish/bin/stockfish-19-lite-single.js'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1)
def w(s): P.stdin.write(s+'\n'); P.stdin.flush()
w('uci'); w('setoption name MultiPV value 6'); w('setoption name Hash value 16'); w('isready')
while 'readyok' not in P.stdout.readline(): pass
def sf(fen):
    w('position fen '+fen); w(f'go nodes {NODES}'); best={}
    while True:
        l=P.stdout.readline()
        if l.startswith('bestmove'): break
        t=l.split()
        if 'multipv' not in t or 'score' not in t or 'upperbound' in t or 'lowerbound' in t: continue
        i=t.index('score'); mv=t[t.index('pv')+1]; d=int(t[t.index('depth')+1]); v=int(t[i+2])
        if t[i+1]=='mate': v=(30000-v) if v>0 else (-30000-v)
        best[int(t[t.index('multipv')+1])]=(mv,v,d)
    return [best[k] for k in sorted(best)]
def cp(e):
    if e.startswith('#'):
        n=int(e[1:]); return 30000-n if n>=0 and not e.startswith('#-') else -30000-n
    return round(float(e)*100)
def enc(b):
    o=np.zeros((64,12),'f4'); bl=not b.turn
    for sq,pc in b.piece_map().items():
        o[sq^56 if bl else sq, pc.piece_type-1+(0 if pc.color==b.turn else 6)]=1
    return np.tile(o,(1,8))
def idx(m,bl):
    f,t=m.from_square,m.to_square
    if bl: f^=56; t^=56
    if m.promotion: return 4096+((f%8)*8+t%8)*4+{5:0,4:1,3:2,2:3}[m.promotion]
    return f*64+t
done=set(); out=f'pos-{slot}.jsonl'
import glob
for f in glob.glob('pos-*.jsonl'):
    for l in open(f):
        try: done.add(json.loads(l)['i'])
        except Exception: pass
O=open(out,'a'); t0=time.time(); ns=np_=0
def sides():
    od=[i for i in json.load(open('order.json')) if i not in done][slot::slots]; want=set(od); buf={}
    for n,l in enumerate(open('sides.jsonl')):
        if n in want: buf[n]=l
    for i in od:
        if os.path.exists('STOP'): return
        yield json.loads(buf[i])
    return
    for n,l in enumerate(open('sides.jsonl')):
        if n%slots==slot and n not in done: yield json.loads(l)
for x in sides():
    if ns>=LIM: break
    b=chess.Board(); pos=[]; prev=None; sd=x['side']
    try:
        for ply,san in enumerate(x['san']):
            m=b.parse_san(san)
            if ply%2==sd and ply>=20 and x['ev'][ply-1] and ply<len(x['ev']) and x['ev'][ply]:
                s=1 if sd==0 else -1; c0=cp(x['ev'][ply-1])*s; c1=cp(x['ev'][ply])*s
                n=b.legal_moves.count()
                if abs(c0)<=400 and n>=3: pos.append((b.copy(stack=False),m,ply,c0,c1,n,prev is not None and m.to_square==prev,b.is_capture(m),b.gives_check(m),b.is_check()))
            prev=m.to_square if b.is_capture(m) else None; b.push(m)
    except ValueError: pass
    R=[]
    if pos:
        e=np.array([x['elo'][sd]]*len(pos),'f4'); eo=np.array([x['elo'][1-sd]]*len(pos),'f4'); X=np.stack([enc(p[0]) for p in pos]); L=[]
        for a in range(0,len(pos),16): L.append(S.run(None,{'tokens':X[a:a+16],'elo_self':e[a:a+16],'elo_oppo':eo[a:a+16]})[0])
        L=np.concatenate(L)
        for p,l in zip(pos,L):
            bd,m,ply,c0,c1,n,rec,capt,chk,inchk=p; ms=list(bd.legal_moves); z=np.array([l[idx(q,not bd.turn)] for q in ms]); z=np.exp(z-z.max()); z/=z.sum()
            o=np.argsort(-z)[:20]; top=[(ms[j].uci(),round(float(z[j]),4)) for j in o]; pm=round(float(z[ms.index(m)]),5)
            r=dict(ply=ply,n=n,c0=c0,c1=c1,m=m.uci(),pm=pm,rec=int(rec),cap=int(capt),chk=int(chk),inc=int(inchk),top=top,clk=x['clk'][ply-2],use=x['clk'][ply-2]-x['clk'][ply])
            if z.max()<0.8: r['sf']=sf(bd.fen())
            R.append(r)
    O.write(json.dumps(dict(i=x['i'],k=x['k'],g=x['g'],elo=x['elo'][sd],opp=x['elo'][1-sd],tc=x['tc'],res=x['res'],side=sd,pos=R))+'\n'); O.flush()
    ns+=1; np_+=len(R)
    if ns%50==0: print(slot,ns,np_,round((time.time()-t0)/ns,2),'s/side',flush=True)
print('end',ns,np_,round((time.time()-t0)/max(1,ns),2))
w('quit')
