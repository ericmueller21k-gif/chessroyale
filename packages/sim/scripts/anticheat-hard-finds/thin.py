"""Why our own judge's games say less: fewer moves read a game? The same reading, one look, on a random share of the positions."""
import os,numpy as np
src=open('person.py').read(); exec(src[:src.index("print('few find")])
from functools import partial
I=[i for i in idx if ng[i]>=24]; N=25
base=np.mean([((g[idx[i]]<N)&late[idx[i]]).sum()/N for i in I]); gl=np.concatenate([[((idx[i].size and ((g[idx[i]]==a)&late[idx[i]]).sum())) for a in range(N)] for i in I])
print('moves read a game from move',START//2+1,round(base,1),'; games with none',round((gl==0).mean(),2),'; game counts 25/50/75%',np.quantile(gl,[.25,.5,.75]))
for keep in (1.,.75,.5,.33):
    for el in (1.,):
        ELOW=el; o={}
        for nm,s in (('honest',0),('20%',.2),('30%',.3)):
            v=[]
            for dr in range(1,2 if s==0 and keep==1 else 3):
                for i in I:
                    j=idx[i]; yy=plant(i,'random',s,dr) if s else y[j]; m=(g[j]<N)&late[j]&(np.random.default_rng([991,dr,i]).random(len(j))<keep); v.append(bf(lo[j][m],e[j][m],yy[m],0,.22) if m.any() else 0)
            o[nm]=100*np.mean(np.array(v)>3)
        print(f'keep {keep}: {base*keep:.1f} moves a game; '+', '.join(f'{a} {b:.1f}%' for a,b in o.items()))
