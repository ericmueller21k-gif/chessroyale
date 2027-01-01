# Header pass: players with 25+ games, candidates for the kinds the headers show, and a random pool for the rest. Prints totals only.
import duckdb, json, time, random
t0=time.time()
c=duckdb.connect('edge.db'); c.execute("set threads=4; set enable_progress_bar=false; set memory_limit='10GB'")
c.execute("""create or replace table s as
 with g as (select *, file_row_number r, cast(regexp_extract(filename,'g(\\d+)\\.',1) as int) f from read_parquet('games/g*.parquet', filename=true, file_row_number=true)),
 x as (select lower(White) k, 0 side, WhiteElo rating, BlackElo opp, WhiteRatingDiff diff, case Result when '1-0' then 1 when '0-1' then 0 else 0.5 end score, WhiteTitle title, ts, TimeControl tc, f, r from g where kw and Result<>'*'
 union all select lower(Black), 1, BlackElo, WhiteElo, BlackRatingDiff, case Result when '0-1' then 1 when '1-0' then 0 else 0.5 end, BlackTitle, ts, TimeControl, f, r from g where kb and Result<>'*')
 select *, case when tc='60+1' then 'bullet' when split_part(tc,'+',1)::int+40*split_part(tc,'+',2)::int<180 then 'bullet' when split_part(tc,'+',1)::int+40*split_part(tc,'+',2)::int<480 then 'blitz' else 'rapid' end speed from x""")
def fnv(s):
    h=0x811c9dc5
    for ch in s.encode('utf-16-le')[::2]: h=((h^ch)*0x01000193)&0xffffffff
    return h
names=c.execute("select k, count(*) n from s group by 1 having n>=25").fetchall()
ok=[(k,n,fnv(k+'#order')) for k,n in names if fnv(k)%8!=0 and fnv(k)%16!=3 and ((fnv(k+'#split')>>16)&1)==1]
print(len(names),'players with 25+ games;',len(ok),'never read before and in the half nothing was fitted on', round(time.time()-t0))
c.execute("create or replace table ok(k varchar, n int, o bigint)")
import csv
with open('ok.csv','w') as fh: csv.writer(fh).writerows(ok)
c.execute("copy ok from 'ok.csv' (header false)")
c.execute("""create or replace table h as select s.*, row_number() over (partition by k order by ts,f,r) n, row_number() over (partition by k,speed order by ts,f,r) ns,
  rating - lag(rating,50) over (partition by k,speed order by ts,f,r) climb, count(*) over (partition by k) total from s join ok using(k)""")
# improvers: a climb past the anchor's 150 within 50 games of one speed, with 25+ games from there on
imp=c.execute("select k, min(n) as frm, any_value(total) from h where climb>150 group by 1 having any_value(total)-min(n)+1>=25").fetchall()
# new and strong: first game in a speed at the starting 1500 and 2000+ later
new=c.execute("select k, max(rating) m from h group by 1 having max(rating)>=1950 and min(case when n<=3 and ns=1 then abs(rating-1500) end)=0").fetchall()
# back after a break: a settled old account whose first game moves far more than a settled one's (the deviation has grown)
back=c.execute("select k, max(abs(diff)) filter (where n=1) d, min(case when n=1 then ts end) t from h group by 1 having max(abs(diff)) filter (where n=1)>=13 and min(case when n=1 then abs(rating-1500) end)>0").fetchall()
# much better in one speed: 400+ between two speeds' middles, each with 15+ games and settled
gap=c.execute("""with p as (select k,speed,median(rating) m,count(*) c,median(abs(diff)) d from h group by 1,2 having count(*)>=8 and median(abs(diff))<=9)
 select a.k, a.speed, a.m, b.speed, b.m, a.c from p a join p b using(k) where a.m-b.m>=350 and a.c>=25""").fetchall()
print('improvers',len(imp),'new strong',len(new),'back',len(back),'gap',len(gap), round(time.time()-t0))
pool=[k for k,n,o in sorted(ok,key=lambda x:x[2])][:14000]
json.dump(dict(imp=imp,new=new,back=back,gap=gap,pool=pool),open('cand.json','w'))
