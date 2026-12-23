"""boxmoves-report.py <watch-tutorial folder> [part]: from every frame, the narrator's box: moves while it shows within one step (a hop), and frames where it covers the glow, a light or a bubble, spills or leaves the window. Only faults that last."""
import json,glob,sys,os
part=sys.argv[2] if len(sys.argv)>2 else '*'
for f in sorted(glob.glob(f'{sys.argv[1]}/tut-{part}--*.json')):
    p,size,th=os.path.basename(f)[4:-5].split('--'); j=json.load(open(f)); m=j.get('moves') or {}; R=m.get('rows') or []; out=[]
    if not R: print(p,size,th,'NO FRAMES'); continue
    faults={}
    for a,b in zip(R,R[1:]+[None]):
        dt=(b['t']-a['t']) if b else 0
        for k in ('glow','lit','bubble'):
            if a['cover'] and a['cover'][k]>8: q=faults.setdefault((a['step'],'covers '+k),[0,0]); q[0]+=dt; q[1]=max(q[1],a['cover'][k])
        for k in ('spill','out'):
            if a[k]: q=faults.setdefault((a['step'],k),[0,0]); q[0]+=dt
        if b and a['o']>=.5 and b['o']>=.5 and not a['dark'] and a['box'] and b['box']:
            d=max(abs(x-y) for x,y in zip(a['box'],b['box']))
            # (A new line starts where its place is: state scene -> line, or line -> line of another step, isn't a hop.)
            if d>8 and not (b['state']=='line' and (a['state']!='line' or a['step']!=b['step'])): out.append(f"  hop {a['step']}>{b['step']} {'same step' if a['step']==b['step'] else 'next step'} {a['box']} > {b['box']} at {b['t']} ms")
    for (s,k),(ms,n) in faults.items():
        if ms>=40: out.append(f'  {s} {k}: {ms} ms, up to {n} px2')
    print(p,size,th,f"{m['frames']} frames, longest gap {m['gap']} ms, {len(out)} things"); [print(o) for o in out]
