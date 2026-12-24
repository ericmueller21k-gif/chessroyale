"""probe-report.py <folder> [size id] [kinds, e.g. cut,edge,on,spill,scroll,small]: what PROBE=1 found beside the pictures, one row per thing with how many pictures show it, worst first."""
import json,glob,os,re,sys,collections
d=sys.argv[1]; z=sys.argv[2] if len(sys.argv)>2 else ''; K=(sys.argv[3] if len(sys.argv)>3 else 'edge,cut,on,spill,scroll,small').split(',')
F=[f for f in sorted(glob.glob(f'{d}/**/*.probe.json',recursive=True)) if z in f]; print(len(F),'pictures')
for k in K:
    c=collections.OrderedDict()
    for f in F:
        for x in json.load(open(f)).get(k,[]): c.setdefault(re.sub(r'\d+(?=[^"]*$)','#',x) if k=='scroll' else x,[]).append(os.path.basename(f)[:-15])
    print(f'## {k}: {len(c)}')
    for x,L in sorted(c.items(),key=lambda q:-len(q[1])): print(f'  {len(L):3} {x}   [{L[0]}]')
