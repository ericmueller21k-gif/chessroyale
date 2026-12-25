import subprocess,json,os
def sh(*a): return subprocess.run(a,capture_output=True,text=True).stdout
def files(ref): return [l for l in sh('git','ls-tree','-r','--name-only',ref,'packages/app/src/i18n').split('\n') if l.endswith('.json')]
def load(ref,p):
    t=sh('git','show',f'{ref}:{p}'); return json.loads(t) if t else {}
B='packages/app/src/i18n/'
areas=[f[len(B):-8] for f in files('origin/main') if f.endswith('/en.json')]
main={a:load('origin/main',f'{B}{a}/en.json') for a in areas}
out={}
for br,c in [('de','de'),('ru','ru'),('pt-br','pt-BR'),('fr','fr'),('es','es')]:
    ref=f'origin/claude/lang-{br}'; mb=sh('git','merge-base',ref,'origin/main').strip()
    new=[];ch=[];gone=[];maindone=0
    for a in areas:
        en0=load(ref,f'{B}{a}/en.json'); tr=load(ref,f'{B}{a}/{c}.json'); mt=load('origin/main',f'{B}{a}/{c}.json')
        for k,v in main[a].items():
            if k not in tr: new.append((a,k,v))
            elif en0.get(k)!=v: ch.append((a,k,en0.get(k),v,tr[k], mt.get(k)))
        for k in tr:
            if k not in main[a]: gone.append((a,k))
    conf=sh('git','merge-tree','--write-tree','--name-only','origin/main',ref).split('\n')
    confs=[l for l in conf if l.startswith('CONFLICT')]
    oth=sh('git','diff','--name-only',mb,ref).split()
    print(c,'base',mb[:9],'total en',sum(map(len,main.values())),'new',len(new),'changed',len(ch),'gone',len(gone),'conflicts',confs,'files',len(oth),[f for f in oth if not f.endswith(f'{c}.json') and not f.endswith(f'{c}.notes.md')])
    out[c]=dict(new=new,ch=ch,gone=gone)
json.dump(out,open('/tmp/claude-0/s/881837694579/scratchpad/langgap.json','w'),ensure_ascii=False)
s=[set((a,k) for a,k,_ in out[c]['new']) for c in out]; print('new in all',len(set.intersection(*s)),'union',len(set.union(*s)))
s=[set((x[0],x[1]) for x in out[c]['ch']) for c in out]; print('changed in all',len(set.intersection(*s)),'union',len(set.union(*s)))
