"""itemsweep-report.py <branch's folder> [main's folder]: the tower's items at every window: what lies on what, what is cut or on the board, and where the chip, the column and the part under it stand elsewhere than on main."""
import json,sys,os,collections
def load(d,f): return {(r['at'],r['words']):r for r in json.load(open(f'{d}/{f}'))['out']}
for f in sorted(x for x in os.listdir(sys.argv[1]) if x.startswith('itemsweep-') and x.endswith('.json')):
    A=load(sys.argv[1],f); M=load(sys.argv[2],f) if len(sys.argv)>2 and os.path.exists(f'{sys.argv[2]}/{f}') else {}; print('##',f[10:-5],len(A),'views')
    for name,D in (('branch',A),('main',M)):
        c=collections.defaultdict(list)
        for k,r in D.items():
            for o in r.get('over',[]):
                if '/mm' in o or o.startswith('mm/'): continue
                c['on '+o].append(k)
            for o in r.get('cut',[]):
                if o!='mm': c['cut '+o].append(k)
            for o in r.get('onBoard',[]):
                if o!='mm': c['board '+o].append(k)
        for o,K in sorted(c.items(),key=lambda x:-len(x[1])): print(f'  {name}: {o} x{len(K)} e.g.',K[0],K[-1])
        if D and not c: print(f'  {name}: clean')
    if M:
        d=collections.defaultdict(list)
        for k,r in A.items():
            for q in ('tools','chip','next'):
                if k in M and r.get(q)!=M[k].get(q): d[q].append((k,M[k].get(q),r.get(q)))
        for q,L in d.items(): print(f'  moved {q} x{len(L)}',L[0],L[len(L)//2])
