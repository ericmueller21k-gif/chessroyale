import json,re
f='/root/.claude/projects/-home-user-chessroyale/0fd2d05b-472d-50ac-b843-bc2915ad84e0.jsonl'
c=[]
def walk(x,o):
    if isinstance(x,str): o.append(x)
    elif isinstance(x,dict): [walk(v,o) for v in x.values()]
    elif isinstance(x,list): [walk(v,o) for v in x]
for l in open(f):
    if '6db3b876-f3de-5a8d-9a44-50e012ad550b' in l:
        o=[]; walk(json.loads(l),o)
        c+=[s for s in o if '# The exam (helper 3' in s and '=== end of the page' in s and 'Notification 1 of 6' in s]
t=c[0]
def cut(a,b):
    i=t.index(a); m=re.compile(b,re.M).search(t,i); L=t[i:m.start()].rstrip().split('\n')
    return '\n'.join(re.sub(r'^ {4}','',l) for l in L)+'\n'
ex=cut('# The exam (helper 3',r'^\s*---\s*$'); ca=cut('# Case reader A: stories',r'^\s*=== end of the page')
open('notes/anticheat/exam.md','w').write(ex); open('notes/anticheat/case-reader-a.md','w').write(ca)
p='notes/anticheat/README.md'; s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
r("| 1 v 1 honest, 30 games, real people | 3 of 5,125 reviewed | |","| 1 v 1 honest, 30 games, REAL people (`reports/anticheat-real.md`) | 3 of 5,125 reviewed; improving players 6 of 1,100 | |\n| 1 v 1, REAL accounts Lichess marked and that were gone, within 10 games (same report; marks aren't only for engines) | 7% reviewed; 16% of those whose results stood out | |")
r("about 41 per 1,000 human-like, nearly all strong; 0 pooled","about 41 per 1,000 human-like (Maia at mixed strengths), nearly all strong; 0 pooled. A harsher mix with Stockfish-like and always-likeliest-move players gave 246: don't quote it as honest people")
r("- Simulated honest players to measure","- From the ideas lane: a player's own earlier games as the baseline, easy moves as the baseline for hard ones, times that don't follow difficulty (details on its page).\n- Simulated honest players to measure")
r("## Who's on what","""## Lessons for every lane
- **Planted engine moves can give themselves away.** Leave out the planting engine's own top moves, put a planted move where an honest one would stand, and send honest and planted players through the same preparation (the exam lane found and closed two such leaks).
- Simulated catch rates look much better than real ones. Always say which kind a number is, on how many players, and against which honest people.
- What the exam can show: with both exams together and nobody flagged, at most 1.0 honest player per 1,000 over 30 games, 3.0 over 60, 6.0 over 90. A claim stands beside today's rules on the same people, never alone.
- D1 refuses a LIKE pattern over 50 bytes; the unit tests' database doesn't yet (a review on Dec 31 caught it).

## Who's on what""")
r("claude/anticheat-not-engines | see STATUS","claude/anticheat-not-engines | session_01JuCWRs42FjvAVhBM1dZM31")
r("claude/anticheat-season | see STATUS","claude/anticheat-season | session_01JuCWRsFwNFMciyJD3tqYvu")
r("claude/anticheat-modes | see STATUS","claude/anticheat-modes | session_01JuCWRvVwKi8PHCK3Q5ZajN")
open(p,'w').write(s)
