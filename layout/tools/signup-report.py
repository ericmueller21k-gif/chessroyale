"""signup-report.py <folder> [size]: from watch-signup's files. For each size: what the page scrolls, what of a card or form is past the window, words cut or on other words, lines taller than their two rows, and every row that moves between two stops of the same form."""
import json,glob,sys,re
d=sys.argv[1]; z=sys.argv[2] if len(sys.argv)>2 else ''
G={'forms':[('up','up-'),('in','in-'),('code','code-')],'claim':[('c-claim','c-')],'pick':[('k-pick','k-')],'account':[('a-card','a-card-'),('a-email-card','a-email-'),('a-pw','a-pw-')],'band':[('b-ask','b-p'),('b-ask','b-s'),('b-ask','b-ch')]}
def top(r): return {k:v for k,v in r['rows'].items()}
for f in sorted(glob.glob(f'{d}/signup-*--*{z}*.json')):
    part,size=f.split('/')[-1][7:-5].split('--'); j=json.load(open(f)); A=j['all']; out=[]
    for k in ('shortest','shortestRow'):
        if k in A: out.append(f'{k}: {A.pop(k)}')
    for n,r in A.items():
        m=[]
        if r['across']>0: m.append(f"ACROSS {r['across']}")
        if r['down']>0 and not n.startswith('a-') and not n.startswith('b-') and 'keys' not in n: m.append(f"scrolls {r['down']}")
        if r['off']: m.append(f"off the window {r['off']}")
        if r['inside'][1]>1 or r['inside'][0]>1: m.append(f"scrolls inside {r['inside']}")
        w=r['wordsBox']; L=r['rows'].get('(line)')
        if w and L and (w[3]-w[1]>36 or w[0]<0 or w[2]>r['rows']['root'][2]+1): m.append(f"line {w} {r['words'][:60]!r}")
        for k in ('edge','cut','on','spill'):
            for x in r['probe'].get(k,[]):
                if 'spin-tile' in x or 'hb-coord' in x: continue
                m.append(f'{k}: {x}')
        if 'kb' in r: 
            k=r['kb']; m.append(f"keys: field {k['field']} button's foot {k['main']} of {k['have']}, together {k['need']}")
        elif 'keys' in n:
            q=r['rows'].get('(main)'); m.append(f"keys: button's foot {q and q[3]} of {r['tall']}")
        if m: out.append(f"  {n}: "+' | '.join(m[:9]))
    for first,pre in G.get(part,[]):
        if first not in A: out.append(f'  no {first}'); continue
        a=top(A[first])
        for n,r in A.items():
            if n==first or not n.startswith(pre) or 'keys' in n: continue
            b=top(r); mv=[f"{k[:24]} {[round(b[k][i]-a[k][i],1) for i in range(4)]}" for k in a if k in b and max(abs(b[k][i]-a[k][i]) for i in range(4))>1]
            if mv: out.append(f"  MOVES {first} -> {n}: "+'; '.join(mv[:5]))
    if part=='forms' and 'in' in A:
        for x,y in (('up','in'),('up','code'),('in','code')):
            a,b=A[x]['rows'],A[y]['rows']; mv=[f"{k} {round(b[k][1]-a[k][1],1)}" for k in ('root','(main)','(line)','.lp-logo','.lp-slides','.lp-guest','.lp-foot') if k in a and k in b and abs(b[k][1]-a[k][1])>1]; h=(b['root'][3]-b['root'][1])-(a['root'][3]-a['root'][1])
            out.append(f"  {x} -> {y}: box taller by {round(h,1)}; down by "+(', '.join(mv) or 'nothing'))
    print(f'### {size} {part}',*[f'\n{x}' for x in out],*[f'\n  BAD {b[:200]}' for b in j['bad']])
