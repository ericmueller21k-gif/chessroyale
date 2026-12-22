import json,glob,sys
for f in sorted(glob.glob(sys.argv[1]+'/standline--*.json')):
    d=json.load(open(f)); print(f.split('/')[-1][11:-5],d['errors'])
    for k,v in d.items():
        if isinstance(v,dict) and 'tries' in v and 'board1' not in k:
            t=v['tries']; print('  ',k,'room',t[0]['room'],sorted({p for x in t for p in x['px']}),'| came',t[0]['says'],'| e.g.',t[min(6,len(t)-1)]['says'],'|',t[-1]['says'],'| BAD',len([x for x in t if x['bad']]),'; '.join(f"{x['says']}={x['bad'][0]}" for x in t if x['bad'])[:260])
        elif v is None: print('  ',k,None)
