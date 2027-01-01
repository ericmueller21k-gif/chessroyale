import json,sys,collections
ds=[json.load(open(f)) for f in sys.argv[1:]]
H=len([k for k in ds[0]["group"]])
names=[r['name'] for r in ds[0]['rows']]
kinds=ds[0]['kinds']
print('KINDS',[(i,k) for i,k in enumerate(kinds)])
for i,n in enumerate(names):
    rs=[d['rows'][i] for d in ds]
    m=len(rs)
    by=[(sum(r['by'][k]['pooled'] for r in rs),sum(r['by'][k]['n'] for r in rs),sum(r['by'][k]['games'] for r in rs)) for k in kinds]
    h=[by[j] for j in range(H) if j!=5]; hh=sum(x[0] for x in h); hn=sum(x[1] for x in h)
    print(f"{n:48s} reads {sum(r['reads'] for r in rs)/m:6.0f} asked {sum(r['asked'] for r in rs)/m:6.0f} onEng {sum(r['onEngine'] for r in rs)/m:.2f} | honest {hh}/{hn}={1000*hh/hn:.1f} |",' '.join(f"{a}/{b}" for a,b,_ in by[:H]),'|',' '.join(f"{a}/{b}({c/b:.1f})" for a,b,c in by[H:]))
for j in range(len(ds[0]['group'])):
    g=[d['group'][j] for d in ds];print(g[0]['name'],{k:sum(x[k] for x in g) for k in('n','before','after','more','fewer')})
print({k:[sum(d['reports'][k][i] for d in ds) for i in range(3)] for k in('honest','cheats')},sum(d['reports']['sides'] for d in ds))
print('marks',ds[0]['marks'])
for j in range(len(kinds)):
    g=[d['spread'][j] for d in ds];n=sum(x['games'] for x in g);print(g[0]['name'],n,[round(sum(x['past'][q] for x in g)/n,3) for q in range(len(g[0]['past']))])
