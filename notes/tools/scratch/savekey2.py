import sys,glob,re,os
nid,name=sys.argv[1:3]
p=max(glob.glob('/root/.claude/projects/-home-user-chessroyale/*.jsonl'),key=os.path.getmtime)
for l in open(p):
    i=l.find('id: '+nid)
    if i<0: continue
    m=re.search(r'([A-Za-z0-9+/=]{512})(?:\\n)+\s*([A-Za-z0-9+/=]{2000,})(?=\\n)',l[i:])
    if m:
        open(f'/tmp/claude-0/s/881837694579/scratchpad/sealed-keys/{name}.sealed','w').write(m[1]+'\n'+m[2]+'\n');print(name,len(m[1]),len(m[2]));break
else: print('not found',name)
