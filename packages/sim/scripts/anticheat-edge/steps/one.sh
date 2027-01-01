#!/bin/bash
# one.sh <i>: download file i, keep an eighth of the players' games, delete
cd ${EDGE_DIR:?the work folder}
i=$1; [ -f games/g$i.parquet ] && exit 0
P=$(v/bin/python -c "import json;print(json.load(open('files.json'))[$i])")
for a in 1 2 3; do curl -sSfL -o hf/$i.parquet "https://huggingface.co/datasets/Lichess/standard-chess-games/resolve/main/$P" && break; sleep 5; done
t=$(date +%T)
v/bin/python - $i <<'PY'
import duckdb,sys,os
i=sys.argv[1]; c=duckdb.connect(); c.execute("set threads=2; set enable_progress_bar=false; set memory_limit='4GB'")
c.execute(f"""copy (
 with g as (select *, try_cast(split_part(TimeControl,'+',1) as int) b, try_cast(split_part(TimeControl,'+',2) as int) inc,
   hash(lower(White))%8=5 kw, hash(lower(Black))%8=5 kb from read_parquet('hf/{i}.parquet') where Event not like '%Casual%')
 select Site, White, Black, Result, WhiteTitle, BlackTitle, WhiteElo, BlackElo, WhiteRatingDiff, BlackRatingDiff,
   epoch(UTCDate + UTCTime)::bigint ts, ECO, Termination, TimeControl, movetext, kw, kb
 from g where (kw or kb) and ((b>=120 and b+40*inc>=160 and b+40*inc<1500) or TimeControl='60+1')
   and coalesce(WhiteTitle,'')<>'BOT' and coalesce(BlackTitle,'')<>'BOT'
) to 'games/t{i}.parquet' (format parquet, compression zstd)""")
os.rename(f'games/t{i}.parquet', f'games/g{i}.parquet')
PY
rm -f hf/$i.parquet; echo "$i downloaded by $t, done $(date +%T) $(du -m games/g$i.parquet 2>/dev/null | cut -f1) MB"
