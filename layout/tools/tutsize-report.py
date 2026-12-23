"""tutsize-report.py <tutsize folder> <watch-tutorial folder>: a tutorial walked while the window changed size (watch-tutsize) against the same steps walked at one size.
Prints the faults seen in more than one frame (one frame alone is this check looking before the page has answered), with when they were seen (ms after the change), what was still wrong once settled, and each settled box, light or glow more than 1 px from the still walk's."""
import json,glob,os,sys
A,B=sys.argv[1:3]
def d(p,q): return max(abs(int(x)-int(y)) for x,y in zip(p.split(','),q.split(',')))
for f in sorted(glob.glob(f'{A}/tutsize-*.json')):
    part,pair,th=os.path.basename(f)[8:-5].split('--'); j=json.load(open(f)); still={}
    for g in glob.glob(f'{B}/tut-{part}--*.json'):
        size=os.path.basename(g).split('--')[1]
        for r in json.load(open(g))['rows']:
            if 'holes' in r: still.setdefault((size,r['step'],(r['text'] or '')[:40]),[]).append(r)
    n=same=0; notes=[]
    for r in j['rows']:
        if r.get('f'): notes.append(f"  settled wrong: {r['n']} {r.get('step')} at {r['to']}: {r['f']}")
        if not r.get('box'): continue
        w=still.get((r['to'],r['step'],r['text']))
        if not w: notes.append(f"  no still picture of {r['step']} at {r['to']}"); continue
        n+=1; best=None; down=128 if r['to'].startswith('tablet-across') else 0  # (his box is measured from the tutorial's own top there, and the still walk's from the screen's, 128 px of black higher)
        sh=lambda q: q and ','.join(str(int(v)+(down if i%2 else 0)) for i,v in enumerate(q.split(',')))
        r={**r,'box':sh(r['box']),'lit':[sh(q) for q in r['lit']],'glow':sh(r.get('glow'))}
        for s in w:
            bad=[]
            if d(r['box'],s['box'])>1: bad.append(f"box {s['box']} > {r['box']}")
            if len(r['lit'])!=len(s['holes']): bad.append(f"lights {len(s['holes'])} > {len(r['lit'])}")
            else: bad+=[f"light {q} > {p}" for p,q in zip(r['lit'],s['holes']) if d(p,q)>1]
            if bool(r.get('glow'))!=bool(s.get('glow')) or (r.get('glow') and d(r.get('glow'),s.get('glow'))>1): bad.append(f"glow {s.get('glow')} > {r.get('glow')}")
            if best is None or len(bad)<len(best): best=bad
        if best: notes.append(f"  {r['n']} {r['step']} at {r['to']} ({'mid-line' if r['mid'] else 'line done'}): "+'; '.join(best))
        else: same+=1
    print(f"{part} {pair} {th}: ended {j['ended']}, errors {len(j['errors'])}, {same} of {n} settled steps match the still walk")
    for k,v in j['faults'].items():
        if v['to']-v['from']>50: print(f"  fault {k}: {v['ms']} ms, {v['from']} to {v['to']} ms after the change")
    print('\n'.join(notes))
