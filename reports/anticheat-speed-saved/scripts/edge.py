import json,glob,math,sys
O='/tmp/claude-0/s/621062872155/scratchpad/out/'
def w(k,n):
    if not n: return '-'
    z=1.96;p=k/n;d=1+z*z/n;c=(p+z*z/2/n)/d;h=z*math.sqrt(p*(1-p)/n+z*z/4/n/n)/d
    return f"{k}/{n} = {1000*p:.1f} ({1000*(c-h):.1f}-{1000*(c+h):.1f})"
def bt(a,b):
    n=a+b;k=min(a,b);return min(1,2*sum(math.comb(n,i) for i in range(k+1))/2**n) if n else 1
ds=[json.load(open(f)) for f in sorted(glob.glob(O+sys.argv[1]))]
print(len(ds),'draws, days',ds[0]['days'])
K=ds[0]['kinds']
for i,r in enumerate(ds[0]['rows']):
    print('\n'+r['name']);T=[0,0]
    for k in K:
        a=sum(d['rows'][i]['by'][k]['pooled'] for d in ds);n=sum(d['rows'][i]['by'][k]['n'] for d in ds);g=sum(d['rows'][i]['by'][k]['games'] for d in ds)/n
        print('  %-64s %s  games %.1f'%(k,w(a,n),g))
        if not k.startswith('Engine every'): T[0]+=a;T[1]+=n
    print('  ALL HONEST',w(*T))
print('\nall read vs none, newly / no longer')
for j,g in enumerate(ds[0]['group']):
    m=sum(d['group'][j]['more'] for d in ds);f=sum(d['group'][j]['fewer'] for d in ds);print('  %-64s +%d -%d p %.3f'%(g['name'],m,f,bt(m,f)))
