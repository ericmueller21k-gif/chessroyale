"""The same reading after every game (`all`, from ply START): who is EVER over the bar, and how many games a user takes. Reuses person.py's numbers."""
import sys,os,numpy as np
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'person.py')).read(); exec(src[:src.index("print('few find")])
NM=int(os.environ.get('GAMES',50)); FIRST=10; TAU=float(os.environ.get('TAU',.22)); NB=int(os.environ.get('DRAWS',4))
def curve(i,yy,skip=None):
    j=idx[i]; m=(g[j]<NM)&late[j]; j=j[m]; yy=yy[m]; q=sig(lo[j][None]+TAU*NODE[:,None]); ee=np.maximum(e[j],q); pr=np.where(yy==1,q,1-q); en=np.where(yy==1,ee,1-ee)
    A=np.zeros((NM,11)); np.add.at(A,g[j],np.log(pr).T); B=np.zeros((NM,10,11)); np.add.at(B,g[j],np.stack([np.log((1-s)*pr+s*en) for s in SH]).transpose(2,0,1))
    A=A.cumsum(0); B=B.cumsum(0); lw=np.log(W); L=lambda X:np.logaddexp.reduce(X+lw,axis=-1); return np.logaddexp.reduce(L(B),axis=1)-np.log(10)-L(A)
I=[i for i in idx if ng[i]>=NM*.96 and len(idx[i])]; hc=np.array([curve(i,y[idx[i]]) for i in I]); LOOK=[n for n in (10,15,20,25,30,40,50,75,100) if n<=NM]
print(f'{len(I)} honest people, {NM} games, read from move {START//2+1}, spread {TAU}')
ever=hc[:,FIRST-1:].max(1); print('honest: highest ever after game 10, top five',np.round(np.sort(ever)[::-1][:5],1),'; ever over 3.0:',(ever>3).sum(),', over 4.6:',(ever>4.6).sum(),'; at each length over 3.0:',{n:int((hc[:,n-1]>3).sum()) for n in LOOK})
for lab,EL in (('',1.),(' (engine agrees a fifth less)',.8)):
    ELOW=EL
    for nm,kd,s in (('15% random','random',.15),('20% random','random',.2),('25% random','random',.25),('30% random','random',.3),('40% random','random',.4),('20% largest gap','gap',.2),('20% hardest (best case)','hard',.2)):
        C2=np.array([curve(i,plant(i,kd,s,d)) for d in range(NB) for i in I]); row=[]
        for bar in (3.,4.6):
            cr=np.maximum.accumulate(C2[:,FIRST-1:],1)>bar; t=np.where(cr.any(1),cr.argmax(1)+FIRST,10**6); md=np.median(t); row.append(f'bar {bar}: '+' '.join(f'{n}:{100*cr[:,n-FIRST].mean():.0f}%' for n in LOOK)+f' median {"none" if md>1e5 else int(md)}')
        b3=np.sort(ever)[::-1][3]; row.append(f'bar {b3:.1f} (3 honest over): {100*(C2[:,FIRST-1:].max(1)>b3).mean():.0f}%')
        print(f'  {nm+lab:45s}'+' || '.join(row))
for nm in ('prepared 2','prepared 4'): c2=np.array([curve(i,plant(i,nm,0,1)) for i in I]); print('  honest,',nm,'past move 10: ever over 3.0',(c2[:,FIRST-1:].max(1)>3).sum(),'of',len(I))
mk=[i for i in MARK if ng[i]>=NM*.96 and (k==i).any()]
if mk:
    for i in mk: idx[i]=np.where(k==i)[0]
    c3=np.array([curve(i,y[idx[i]]) for i in mk]); print(f'  marked by Lichess since (any reason): {len(mk)}; over 3.0 at the end {(c3[:,-1]>3).sum()}, ever {(c3[:,FIRST-1:].max(1)>3).sum()}; over 4.6 {(c3[:,-1]>4.6).sum()}, over 10 {(c3[:,-1]>10).sum()}; top',np.round(np.sort(c3[:,-1])[::-1][:15],1))
np.save(f'honest{NM}{"f" if FRESH else ""}.npy',hc)
