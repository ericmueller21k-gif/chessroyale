# the same positions read at a level UP points higher: a user whose rating has already climbed with the engine's help
import sys,time,json,os; ROOT=os.path.abspath(__file__).rsplit('/packages/',1)[0]
import chess, numpy as np, onnxruntime as ort
slot,slots,UP,GM,KM=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5])
so=ort.SessionOptions(); so.intra_op_num_threads=1; so.inter_op_num_threads=1
S=ort.InferenceSession(ROOT+'/packages/maia-worker/model/maia3-23m-int8.onnx',so,providers=['CPUExecutionProvider'])
import importlib.util,re
src=open(ROOT+'/packages/sim/scripts/anticheat-hard-finds/judge.py').read(); exec(src[src.index('def enc(b)'):src.index('done=set()')])
J={}
import glob
for f in glob.glob('pos-*.jsonl'):
    for l in open(f):
        try: s=json.loads(l)
        except Exception: continue
        if 0<=s['k']<KM and s['g']<GM: J[s['i']]=s
O=open(f'up{UP}-{slot}.jsonl','w'); t=time.time(); n=0
for m,l in enumerate(open('sides.jsonl')):
    if m not in J or m%slots!=slot: continue
    x=json.loads(l); s=J[m]; want={p['ply'] for p in s['pos'] if 'sf' in p}
    if not want: continue
    b=chess.Board(); B=[]
    for ply,san in enumerate(x['san']):
        if ply in want: B.append((ply,b.copy(stack=False)))
        b.push_san(san)
        if ply>=max(want): break
    X=np.stack([enc(q) for _,q in B]); e=np.full(len(B),min(2600,s['elo']+UP),'f4'); eo=np.full(len(B),min(2600,s['opp']+UP),'f4')
    L=np.concatenate([S.run(None,{'tokens':X[a:a+16],'elo_self':e[a:a+16],'elo_oppo':eo[a:a+16]})[0] for a in range(0,len(B),16)]); R={}
    for (ply,q),z in zip(B,L):
        ms=list(q.legal_moves); v=np.array([z[idx(h,not q.turn)] for h in ms]); v=np.exp(v-v.max()); v/=v.sum(); o=np.argsort(-v)[:20]; R[ply]=[(ms[j].uci(),round(float(v[j]),4)) for j in o]
    O.write(json.dumps(dict(i=m,up=R))+'\n'); n+=1
print('end',n,round(time.time()-t))
