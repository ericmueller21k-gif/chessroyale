"""box-newcover.py <main folder> <branch folders,comma> [part] [least percent]: what the narrator's box covers on the branch at a step and doesn't on main (watch-tutorial's JSON). Buttons, clocks and named things; the same step names are matched, the best of main's lines counts."""
import json,glob,sys,os,re,collections
main,br=sys.argv[1],sys.argv[2].split(','); part=sys.argv[3] if len(sys.argv)>3 else '*'; least=int(sys.argv[4]) if len(sys.argv)>4 else 50
SKIP=('.fd-menu-item','.timer-fill','.gk-','.you-pawn','.qtype-','.gchat-','.gline-','.lchat','.qchat','.qhead','.fd-logo','.tut-town','.tut-duel-sq')
def load(f):
    d=collections.defaultdict(dict)
    for r in json.load(open(f))['rows']:
        for u in r.get('under') or []:
            if any(s in u for s in SKIP): continue
            k,p=u.rsplit(' ',1); k=re.sub(r'\d+:\d+|\d+ seconds|\d+','#',k); d[r['step']][k]=max(d[r['step']].get(k,0),int(p.strip('%')))
    return d
O=collections.OrderedDict()
for f in sorted(x for b in br for x in glob.glob(f'{b}/tut-{part}--*.json')):
    g=f'{main}/{os.path.basename(f)}'
    if not os.path.exists(g): continue
    p,size,_=os.path.basename(f)[4:-5].split('--'); A,B=load(g),load(f)
    for st in B:
        for k,v in B[st].items():
            m=A.get(st,{}).get(k,0)
            if v>=least and m<least: O.setdefault((p,st,k),[]).append(f"{size.rsplit('-',1)[1]}:{v}%(main {m}%)")
for (p,st,k),v in O.items(): print(p,st,k[:80],'@',' '.join(v))
