import json,sys,math
ds=[json.load(open(f)) for f in sys.argv[1:]]
def w(k,n):
    z=1.96;p=k/n;d=1+z*z/n;c=(p+z*z/2/n)/d;h=z*math.sqrt(p*(1-p)/n+z*z/4/n/n)/d
    return f"{k}/{n} = {1000*p:.1f} ({1000*(c-h):.1f} to {1000*(c+h):.1f})"
for i,r in enumerate(ds[0]['rows']):
    rs=[d['rows'][i] for d in ds];o=[]
    for k in ds[0]['kinds']:o.append(w(sum(x['by'][k]['pooled'] for x in rs),sum(x['by'][k]['n'] for x in rs)))
    print(f"{r['name'][:62]:62s} reads {sum(x['reads'] for x in rs)/len(rs):5.0f} | "+' | '.join(o))
print(ds[0]['kinds'],[d['reports'] for d in ds][:1]);print([g for d in ds for g in d['group']])
