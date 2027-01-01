import json,re,html,collections
S='/tmp/claude-0/s/881837694579/scratchpad/held/'
d=json.load(open(S+'all.json'))
kw=re.compile(r'message only|by message|for this message|in this message|not in (?:a|any) file|public repo|never a file|never in a file|kept out of|keep (?:it|this|them|both|the numbers|1 to 4) out|out of the repo|out of every file|private',re.I)
extra='24483f98 2fd6815f 6a1222b8 1c3faf2a 96b15eba 1ae8151d eb51d3f5 c1916417 b61d8fc1'.split()
exam=('2f7b4457','b25a2f57','c2405c9c')
def when(h):
    m=re.search(r'queued at: (\S+)',h); return m.group(1).rstrip('Z') if m else ''
pick={}
for i,(h,b) in d.items():
    t=when(h)
    if i.startswith(exam): continue
    if t>='2026-12-31T21:00' or kw.search(b) or i[:8] in extra: pick[i]=(t,h,html.unescape(b))
print(len(pick),sum(len(v[2]) for v in pick.values()))
flags={
 'email':r'[\w.+-]+@[\w-]+\.[a-z]{2,}',
 'key':r'(sk|pk|whsec|rk)_(live|test)?_?\w{10,}|Bearer \w{12,}|-----BEGIN|AKIA\w{12}|ghp_\w+|eyJ[\w-]{20,}|[A-Za-z0-9+/]{60,}={0,2}|\b[0-9a-f]{64}\b',
 'exam':r'kept[- ]back|keeps? back|kept kinds?|swapp?ed|swaps? ',
 'marks':r'lichess\.org/@|tosViolation|marked accounts?|user ?names?|real name',
 'phone':r'\+?1?[ (-]*\d{3}[ )-]+\d{3}-\d{4}',
 'addr':r'\b\d{2,5} [A-Z]\w+ (St|Ave|Rd|Dr|Ln|Blvd|Street|Avenue|Road|Drive|Lane)\b'}
for n,r in flags.items():
    hits=[(i,m.group(0)[:50],v[2][max(0,m.start()-70):m.end()+70].replace('\n',' ')) for i,v in pick.items() for m in re.finditer(r,v[2],re.I if n in('exam','marks') else 0)]
    print('==',n,len(hits))
    seen=collections.Counter()
    for i,m,c in hits:
        seen[i]+=1
        if seen[i]<=(3 if n=='exam' else 2): print('  ',i[:8],m[:34],'|',re.sub(r'\s+',' ',c)[:190])
