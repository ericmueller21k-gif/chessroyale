S=/tmp/claude-0/s/621062872155/scratchpad; cd $S/wt; SF=$S/sf/x/stockfish/stockfish-ubuntu-x86-64-avx2
for i in 0 1 2 3; do npx tsx packages/sim/scripts/deep-real-games.ts $S/out/strong-all.json $S/out/sp-$i.json $i 4 > $S/out/sp-$i.log 2>&1 & done; wait
python3 -I - <<'PY'
import json
S='/tmp/claude-0/s/621062872155/scratchpad/out/'
r=sorted(sum((json.load(open(f'{S}sp-{i}.json')) for i in range(4)),[]),key=lambda x:(x['p'],x['ply']))
json.dump(r,open(S+'sp.json','w')); print(len(r),len({x['p'] for x in r}))
PY
for i in 0 1 2 3; do DEEP_BOTH_ONLY=1 npx tsx packages/sim/scripts/deep-one-search.ts $i 4 $S/out/sboth-$i.json $SF $S/out/sp.json > $S/out/sboth-$i.log 2>&1 & done; wait
echo strong done
