"""box-same.py <main's watch-tutorial folder> <branch's folder> [size id]: steps where the narrator's box stands elsewhere than on main (px moved), and steps only one of them has. For phones, where it should be the same."""
import json,glob,os,sys
z=sys.argv[3] if len(sys.argv)>3 else '*'
for f in sorted(glob.glob(f'{sys.argv[2]}/tut-*--{z}--*.json')):
    g=os.path.join(sys.argv[1],os.path.basename(f))
    if not os.path.exists(g): print(os.path.basename(f),'not on main'); continue
    def rows(p):
        o={}; c={}
        for r in json.load(open(p))['rows']:
            if not r.get('box'): continue
            k=(r['step'],r.get('text','')[:200]); c[k]=c.get(k,0)+1; o[k+(c[k],)]=[int(float(n)) for n in (r['box'].split(',') if isinstance(r['box'],str) else r['box'])]
        return o
    a,b=rows(g),rows(f); d=[(k[0],max(abs(x-y) for x,y in zip(a[k],b[k])),a[k],b[k]) for k in b if k in a and max(abs(x-y) for x,y in zip(a[k],b[k]))>1]
    print(os.path.basename(f)[4:-5],len(b),'lines; elsewhere:',len(d),'; only on one:',[k[0] for k in set(a)^set(b)]); [print('   ',*x) for x in d]
