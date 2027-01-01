import json,sys
o=[]
for p in json.load(open(sys.argv[1])):
    o.append(dict(name=p['name'],line=p['line'],fen=p['epd'],known={k:[m['san'] for m in v['known']] for k,v in p['nodes'].items()},plain=[k for k,v in p['nodes'].items() if v['plain']],ply={k:v['ply'] for k,v in p['nodes'].items()},first={k:v['known'][0]['san'] for k,v in p['nodes'].items()}))
json.dump(o,open(sys.argv[2],'w'))
