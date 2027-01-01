# known.py : from tree50.tsv (walk tree 2200 19 50 <August files>), the moves 10% or more of strong games played in every position they reach
import chess
o=open('data/known.tsv','w')
for l in open('data/tree50.tsv'):
    n,epd,line,leg,mv=l.rstrip('\n').split('\t'); n=int(n); mv=[(m.split(':')[0],int(m.split(':')[1])) for m in mv.split(' ')]
    if not line or len(line.split())<5: continue
    k=[m for m,x in mv if x>=.1*n]; b=chess.Board(epd+' 0 1'); last=line.split()[-1]
    plain=b.is_check() or mv[0][1]>=.9*n or ('x' in last and 'x' in k[0] and mv[0][1]>=.6*n)
    o.write('%s\t%d\t%s\n'%(epd,plain,' '.join(k)))
