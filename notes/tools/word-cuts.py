import re,html,os,sys
B='/tmp/claude-0/s/881837694579/scratchpad/notes/notes/'
src=[('Home, queue, end pages and pop-ups','pr-body-tight-words-front.md'),('Matches','pr-body-tight-words-match.md'),('Shop, crates and coins','pr-body-tight-words-shop.md'),('Settings, friends, profile and chat','tight-words-account.md'),('Town','pr-body-tight-words-town.md'),('Handbook','tight-words-handbook.md')]
def f(s):
    s=html.escape(s.replace('\\|','|'),quote=False)
    s=re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',s); s=re.sub(r'`(.+?)`',r'\1',s); s=re.sub(r'(?<!\*)\*([^*]+)\*(?!\*)',r'<i>\1</i>',s)
    return s.replace('&lt;br&gt;','<br>')
n=0; out=[]
for title,name in src:
    p=B+name
    if not os.path.exists(p): print('missing',name); continue
    t=re.split(r'\*\*Suggestions for Eric|\n#+ [^\n]*(?:uggest|tutorial)',open(p).read().split('\n',1)[1])[0]
    rows=[]; screen=''
    for l in t.splitlines():
        if l.startswith('#'): screen=l.strip('# ').strip()
        if not l.startswith('|'): continue
        c=[x.strip() for x in re.split(r'(?<!\\)\|',l)[1:-1]]
        if set(''.join(c))<=set('-: ') or 'Before' in c or 'Now' in c: continue
        if len(c)==2: c=[screen]+c
        if len(c)>3: c=c[:3]
        if len(c)==3: rows.append(c)
    print(name,len(rows))
    out.append(f'<h2>{title}</h2>')
    for s,b,a in rows:
        n+=1
        gone=bool(re.match(r'\W*(gone|cut)\b',a.lower())); a=re.sub(r'^\(cut(?:: (.*))?\)$',lambda m:'Gone'+(f' ({m[1]})' if m[1] else ''),a)
        a=re.sub(r'^\(?gone\)?',r'Gone',a); a=a.replace('(cut; ','Gone (').replace('that sentence gone','That sentence is gone').replace('(three endings cut)','The three endings are gone')
        out.append(f'<section><p class="s"><b class="n">{n}</b> {f(s)}</p><div class="two"><div><h3>Before</h3><p>{f(b)}</p></div><div class="new{" gone" if gone else ""}"><h3>After</h3><p>{f(a)}</p></div></div></section>')
css='''body{font:16px/1.4 system-ui,sans-serif;background:#f3f1ec;color:#1b1b1b;margin:0 auto;padding:16px;max-width:820px}h1{font-size:22px;margin:4px 0}h2{font-size:19px;margin:26px 0 4px}
section{background:#fff;border-radius:14px;padding:10px 14px;margin:10px 0}.s{margin:0 0 8px;font-weight:600}.n{background:#f2c14e;color:#111;border-radius:8px;padding:1px 8px;margin-right:6px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.two p{margin:0;overflow-wrap:anywhere}h3{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#777;margin:0 0 4px}.new{background:#eef7ee;border-radius:10px;padding:8px}.gone p{color:#888}
@media(prefers-color-scheme:dark){body{background:#17181b;color:#eee}section{background:#232529}.new{background:#21352a}h3{color:#aaa}.gone p{color:#999}}'''
open('/tmp/claude-0/s/881837694579/scratchpad/eric/word-cuts.html','w').write(f'<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Word cuts</title><style>{css}</style><h1>Words cut from the game</h1><p>Any line can come back. Just say its number.</p>'+''.join(out))
print('total',n)
