"""One person over N games: hard finds seen against expected, and engine users planted on the same people. Bars come from the other half."""
import numpy as np, sys, json, glob, os
z=np.load('fit.npz'); R,p,pu,y,half=z['R'],z['p'],z['pu'],z['y'],z['half']; C={n:i for i,n in enumerate(z['cols'])}; c=lambda n:R[:,C[n]]
P=json.load(open('people2.json')); more=json.load(open('more.json')); FRESH='FRESH' in os.environ
CLEAN=[a for a,b in more if not b] if FRESH else json.load(open('clean.json')); MARK=[a for a,b in more if b] if FRESH else json.load(open('marked.json'))
HARD=float(os.environ.get('HARD',.2)); NS=[int(x) for x in os.environ.get('NS','10,25,50,100').split(',')]; UP='UP' in os.environ; TH=float(os.environ.get('TH',.01)); ELOW=float(os.environ.get('ELOW',1)); DR=int(os.environ.get('DR',3))
k=c('k').astype(int); g=c('g').astype(int); g3=c('g3'); p=np.clip(p,.004,.996); lo=np.log(p/(1-p)); hardq=p<=HARD
if UP: pu=np.clip(pu,.004,.996); lu=np.log(pu/(1-pu))
# how often another engine's move (the full network, 150,000 nodes) is in the small search's near-best set, by Maia's chance (other.py)
oth={(a[0],a[1]):a[3] for a in map(json.loads,open('other.jsonl'))}
bins=np.array([0,.03,.08,.15,.25,.4,.6]); hit=[[] for _ in bins]
for f in glob.glob('pos-*.jsonl'):
    for l in open(f):
        try: s=json.loads(l)
        except Exception: continue
        if s['k']>=0: continue
        for w in s['pos']:
            o=oth.get((s['i'],w['ply']))
            if not o or len(w.get('sf',()))<2: continue
            E=1/(1+np.exp(-.00368208*np.clip(np.array([v[1] for v in w['sf']],'f8'),-2000,2000))); d=E[0]-E
            if len(d)>=6 and d[-1]<=TH: continue
            mm=dict(map(tuple,w['top'])); good=[v[0] for v,x in zip(w['sf'],d) if x<=TH]; hit[np.digitize(sum(mm.get(v,0) for v in good),bins)-1].append(o in good)
eng=np.array([(sum(h)+1.5)/(len(h)+2) for h in hit]); e=eng[np.digitize(g3,bins)-1]
print('another engine finds it, by chance bin',[(round(float(x),2),len(h)) for x,h in zip(eng,hit)])
START=int(os.environ.get('START',20)); late=c('ply')>=START  # (the first ply read: 20 is move 11)
idx={i:np.where(k==i)[0] for i in CLEAN}; ng={i:0 for i in range(len(P))}
for a in set(map(tuple,z['meta'])): ng[int(a[0])]+=1
H={i:((i*2654435761)%2**32)>>31 for i in range(len(P))}; band=[x['band'] for x in P]; BN=['<1200','1200-1499','1500-1799','1800-2099','2100-2399','2400+']
sig=lambda x:1/(1+np.exp(-x)); SH=np.array([.1,.2,.3,.4,.5,.6,.7,.8,.9,1.])
def shift(l,yy,sd=.35):
    d=0.
    for _ in range(6): q=sig(l+d); d+=((yy-q).sum()-d/sd**2)/((q*(1-q)).sum()+1/sd**2)
    return d
NODE=np.linspace(-2.5,2.5,11); W=np.exp(-NODE**2/2); W/=W.sum()
lse=lambda a,w=None:np.log((np.exp(a-a.max())*(1 if w is None else w)).sum())+a.max()
def bf(l,ee,yy,mid,tau):
    """log odds of 'an engine on a share of these moves' against 'a person', both free to differ from their level by mid +- tau"""
    q=sig(l[None]+mid+tau*NODE[:,None]); pr=np.where(yy==1,q,1-q); en=np.where(yy==1,np.maximum(ee,q),1-np.maximum(ee,q)); h=np.log(pr).sum(1)
    c=np.array([np.log((1-s)*pr+s*en).sum(1) for s in SH]); return lse(np.concatenate(c),np.tile(W,len(SH))/len(SH))-lse(h,W)
def fitspread(I,N):
    """beta (how much of the level shift on easier moves carries to hard ones) and tau (what differs between honest people for good)"""
    D=[]
    for i in I:
        j=idx[i]; j=j[g[j]<N]; h=hardq[j]; D.append((lo[j][h],y[j][h],shift(lo[j][~h],y[j][~h]),))
    best=(-1e18,)
    for B in (0,.3,.6,.9,1.2):
        for t in (.05,.1,.2,.3,.4,.5):
            v=0
            for l,yy,d in D:
                if len(l): q=sig(l[None]+B*d+t*NODE[:,None]); v+=lse(np.log(np.where(yy==1,q,1-q)).sum(1),W)
            best=max(best,(v,B,t))
    return best[1:]
def reads(i,N,yy,L=lo):
    j=idx[i]; m=(g[j]<N)&late[j]; j=j[m]; yy=yy[m]; h=hardq[j] if L is lo else sig(L[j])<=HARD; l=L[j]; q=sig(l); O=yy[h].sum(); X=q[h].sum(); V=(q[h]*(1-q[h])).sum()+1e-9; d=shift(l[~h],yy[~h]); B,t=SP[H[i]]
    return dict(n=int(h.sum()),O=O,X=X,V=V,d=d,z=(O-X)/V**.5,hard=bf(l[h],e[j][h],yy[h],B*d,t) if h.any() else 0.,all=bf(l,e[j],yy,0,SA[H[i]]))
def plant(i,kind,s,sd):
    r=np.random.default_rng(sd*100003+i); j=idx[i]; yy=y[j].copy()
    if kind.startswith('prepared'):
        w=np.zeros(len(j),bool)
        for G in np.unique(g[j]): a=np.where(g[j]==G)[0]; w[a[:int(kind[-1])]]=True
    elif kind=='random': w=r.random(len(j))<s
    else:
        w=np.zeros(len(j),bool)
        for G in np.unique(g[j]): a=np.where(g[j]==G)[0]; w[a[np.argsort(p[j][a] if kind=='hard' else -c('d2')[j][a])[:int(len(a)*s+r.random())]]]=True
    yy[w]=r.random(w.sum())<e[j][w]*(1 if kind.startswith('prep') else ELOW); return yy
print('few find (chance at most',HARD,'):')
for a in range(6):
    I=[i for i in idx if band[i]==a and ng[i]]
    if I: j=np.concatenate([idx[i] for i in I]); h=hardq[j]; G=sum(ng[i] for i in I); print('  ',BN[a],len(I),'people',G,'games:',round(h.sum()/G,2),'hard positions a game, found',f'{y[j][h].mean():.3f}','expected',f'{p[j][h].mean():.3f}','| easier ones found',f'{y[j][~h].mean():.3f}','expected',f'{p[j][~h].mean():.3f}')
USERS=(('15% random','random',.15),('20% random','random',.2),('25% random','random',.25),('30% random','random',.3),('40% random','random',.4),('20% largest gap','gap',.2),('20% hardest (best case)','hard',.2))
for N in NS:
    I=[i for i in idx if ng[i]>=N*.96 and len(idx[i])]
    if len(I)<40: continue
    SP=[(.45,.2)]*2; SA=[float(os.environ.get('TAU',.22))]*2  # (fitted on the first 217 people at 25 games, then frozen)
    hon={i:reads(i,N,y[idx[i]]) for i in I}; f=lambda n:np.array([hon[i][n] for i in I],'f8')
    ra=f('O')/f('X'); luck=np.mean(f('V')/f('X')**2); good=max(0,ra.var(ddof=1)-luck)
    print(f'\n== {N} games, {len(I)} honest: hard positions {f("n").mean():.0f}, expected finds {f("X").mean():.1f}; found/expected 5% {np.quantile(ra,.05):.2f}, median {np.median(ra):.2f}, 95% {np.quantile(ra,.95):.2f}, 99% {np.quantile(ra,.99):.2f}, max {ra.max():.2f}; z sd {f("z").std():.2f}; spread for good {good**.5:.2f} against luck {luck**.5:.2f}; (beta,tau) {SP}, all tau {np.round(SA,2)}')
    us={}
    for nm,kd,s in USERS:
        us[nm]={(i,dr):reads(i,N,plant(i,kd,s,dr)) for dr in range(DR) for i in I}
        if UP: us[nm+', rating risen']={(i,dr):reads(i,N,plant(i,kd,s,dr),lu) for dr in range(DR) for i in I if not np.isnan(lu[idx[i][g[idx[i]]<N]]).any()}
    print('   found/expected of users, median (lowest tenth):',', '.join(f'{nm} {np.median([v["O"]/max(v["X"],.1) for v in u.values()]):.2f} ({np.quantile([v["O"]/max(v["X"],.1) for v in u.values()],.1):.2f})' for nm,u in us.items()))
    for rd in ('z','hard','all'):
        v=np.sort(f(rd))[::-1]
        for nm0,bar in (('2 in 100 over',v[round(len(I)*.02)]),('none over',v[0])):
            print(f'   {rd:5s} {nm0:13s} bar {bar:5.1f} | '+' | '.join(f'{nm} {100*np.mean([w[rd]>bar for w in u.values()]):.0f}%' for nm,u in us.items()))
        if rd!='z': print(f'         at 20 to 1 (3.0): honest {sum(v>3)} of {len(I)}, at 100 to 1 {sum(v>4.6)}, five highest {np.round(v[:5],1)}; '+' | '.join(f'{nm} {100*np.mean([w[rd]>3 for w in u.values()]):.0f}%' for nm,u in us.items()))
    print('   found at 3.0 by rating (all):',' | '.join(f'{BN[a]} ({sum(band[i]==a for i in I)}) honest {sum(hon[i]["all"]>3 for i in I if band[i]==a)}, '+', '.join(f'{nm} {100*np.mean([w["all"]>3 for q,w in us[nm].items() if band[q[0]]==a]):.0f}%' for nm in ('20% random','25% random','40% random')) for a in range(6) if any(band[i]==a for i in I)))
    for nm in ('prepared 2','prepared 4'):
        u=[reads(i,N,plant(i,nm,0,1)) for i in I]; print(f'   honest, {nm} moves a game past move 10: over 3.0 hard {sum(w["hard"]>3 for w in u)}, all {sum(w["all"]>3 for w in u)} of {len(I)}')
    mk=[i for i in MARK if ng[i]>=N*.96 and (k==i).any()]
    for i in mk: idx[i]=np.where(k==i)[0]
    m={i:reads(i,N,y[idx[i]]) for i in mk}
    for rd in ('hard','all'):
        v=np.sort([x[rd] for x in m.values()])[::-1]; w=np.sort(f(rd))[::-1]
        if len(v): print(f'   Lichess-marked since (any reason), {rd}: over 3.0 {sum(v>3)} of {len(v)} (unmarked {sum(w>3)} of {len(w)}), over 4.6 {sum(v>4.6)} ({sum(w>4.6)}), over all unmarked {sum(v>w[0])}; highest {np.round(v[:12],1)}')
    for i in mk: idx.pop(i)
    json.dump(dict(honest={i:[round(float(hon[i][r]),2) for r in ('z','hard','all')] for i in I},marked={i:[round(float(m[i][r]),2) for r in ('z','hard','all')] for i in mk}),open(f'read{N}.json','w'))
