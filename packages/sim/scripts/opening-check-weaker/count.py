# count.py visits.tsv set.json tag : by rating, share of moves that are known. One visit per person per position. Plain moves aren't counted, and the line goes on past them.
import sys,json,collections
S=json.load(open(sys.argv[2])); B=[1000,1200,1400,1600,1800,2000,2100,2200]
def band(r):
    if r>=2200: return 2200
    if 2050<r<2200: return 2100
    for n in B[:6]:
        if abs(r-n)<=50: return n
D=lambda:collections.defaultdict(lambda:[0,0])
A,A2,R,O,F=D(),D(),D(),D(),D(); T=collections.defaultdict(list); seen=set(); P=collections.defaultdict(list)
def add(t,k,ok): t[k][1]+=1; t[k][0]+=ok
for l in open(sys.argv[1]):
    f=l.rstrip('\n').split('\t'); i=int(f[0]); ply=int(f[8]); mv=[x.split(':') for x in f[9:]]; seq=[]
    for m in mv:                       # cut the line where it leaves the known positions
        if m[1]=='x': break
        seq.append(m)
        if m[1] in '0q': break
    el=(int(f[6]),int(f[7])); wh=(f[4],f[5])
    for d,m in enumerate(seq):
        who=wh[(ply+d)%2]; b=band(el[(ply+d)%2])
        if not b or m[1] in 'pq': continue
        if (i,d,who) in seen: continue
        seen.add((i,d,who)); ok=m[1]=='1'
        add(A,(b,d),ok); add(A2,(b,'bl' if f[1]=='b' else 'ra'),ok)
        if d<2: add(O,(b,i),ok)
        P[b,who].append((i,ok))
        if ok: T[b,f[1]].append(int(m[2]))
    a=band(el[0])
    if a and a==band(el[1]):           # both players at the same level: runs of counted moves, both sides
        c=[m for m in seq if m[1] in '01']
        for n in (1,2,3,4,5,6):
            if len(c)>=n or (c and c[-1][1]=='0'): add(R,(a,n),len(c)>=n and all(m[1]=='1' for m in c[:n]))
pc=lambda t,k:'%4.0f%% (%d)'%(100*t[k][0]/max(1,t[k][1]),t[k][1])
print('each move, by half-move after the position; then blitz, rapid')
for n in B: print(n,*[pc(A,(n,d)) for d in range(6)],'|',pc(A2,(n,'bl')),pc(A2,(n,'ra')))
print('N counted moves in a row, both players at that level')
for n in B: print(n,*[pc(R,(n,k)) for k in range(1,7)])
print('seconds on known moves (half / 90% / 95% within): blitz, rapid')
for n in B:
    for s in 'br':
        t=sorted(T[n,s]); print(n,s,len(t),*([t[int(len(t)*q)] for q in (.5,.9,.95)] if t else []),end='  ')
    print()
print('by opening, first two half-moves:',*B)
for i,s in enumerate(S): print(*['%3.0f'%(100*O[n,i][0]/max(1,O[n,i][1])) for n in B],O[2200,i][1],s['name'])
mean=lambda n:sum(O[n,i][0]/O[n,i][1] for i in range(len(S)) if O[n,i][1]>20)/max(1,sum(O[n,i][1]>20 for i in range(len(S))))
print('every opening counted the same:',*['%d: %.0f%%'%(n,100*mean(n)) for n in B])
