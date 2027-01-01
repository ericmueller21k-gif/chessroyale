S=/tmp/claude-0/s/621062872155/scratchpad; cd $S/wt; SF=$S/sf/x/stockfish/stockfish-ubuntu-x86-64-avx2
for i in 0 1 2 3; do npx tsx packages/sim/scripts/deep-real-games.ts $S/out/real-games.json $S/out/rp-$i.json $i 4 > $S/out/rp-$i.log 2>&1 & done; wait
python3 -I - <<'PY'
import json
S='/tmp/claude-0/s/621062872155/scratchpad/out/'
r=sorted(sum((json.load(open(f'{S}rp-{i}.json')) for i in range(4)),[]),key=lambda x:(x['p'],x['ply']))
json.dump(r,open(S+'rp.json','w')); print(len(r),len({x['p'] for x in r}))
PY
for i in 0 1 2 3; do npx tsx packages/sim/scripts/deep-one-search.ts $i 4 $S/out/rboth-$i.json $SF $S/out/rp.json > $S/out/rboth-$i.log 2>&1 & done; wait
for i in 0 1 2 3; do npx tsx packages/sim/scripts/deep-one-search.ts $i 4 $S/out/both-$i.json $SF > $S/out/both-$i.log 2>&1 & done; wait
