# The games of the pool and the candidates (their first 45 from where reading starts), as lines for features.ts.
import duckdb, json, sys
d=json.load(open('cand.json')); c=duckdb.connect('edge.db'); c.execute("set threads=4; set enable_progress_bar=false; set memory_limit='10GB'; set preserve_insertion_order=false")
frm={k:a for k,a,_ in d['imp']}
who=set(d['pool'])|set(frm)|{x[0] for x in d['new']}|{x[0] for x in d['back']}|{x[0] for x in d['gap']}
import csv
with open('who.csv','w') as fh: csv.writer(fh).writerows([[k,frm.get(k,1)] for k in who])
c.execute("create or replace table who(k varchar, a int)"); c.execute("copy who from 'who.csv' (header false)")
# (Everybody from their first game; an improver also from the climb on.)
c.execute("""copy (select h.k, h.n, h.ns, h.side, h.rating, h.opp, h.diff, h.score, h.title, h.ts, h.tc, h.speed, h.climb, lag50.r50 as then50, g.Termination term, g.movetext mt, (hash(h.k)//8)%4 p
 from h join who on h.k=who.k and (h.n<=45 or (h.n>=who.a and h.n<who.a+45))
 join (select k k2,n n2, lag(rating,50) over (partition by k,speed order by n) r50 from h) lag50 on lag50.k2=h.k and lag50.n2=h.n
 join (select *, file_row_number r, cast(regexp_extract(filename,'g(\\d+)\\.',1) as int) f from read_parquet('games/g*.parquet', filename=true, file_row_number=true)) g on g.f=h.f and g.r=h.r)
 to 'sides' (format json, partition_by (p), overwrite_or_ignore true)""")
print(len(who),'people', c.execute("select count(*) from h join who on h.k=who.k and (h.n<=45 or (h.n>=who.a and h.n<who.a+45))").fetchall())
