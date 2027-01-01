S=/tmp/claude-0/s/621062872155/scratchpad; cd $S/bank2
until [ $(ls $S/out/rep-m[1-4].json 2>/dev/null | wc -l) = 4 ]; do sleep 10; done
rm -f packages/sim/data/fairplay-maia.json.gz
for i in 0 1 2 3; do ( npx tsx packages/sim/scripts/fairplay-bank.ts $((30+i)) 4 42; BANK_CROWD=2400 npx tsx packages/sim/scripts/fairplay-bank.ts $((44+i)) 4 56 ) > $S/out/bank2-$i.log 2>&1 & done; wait
npx tsx packages/sim/scripts/fairplay-bank.ts pack
npx tsx packages/sim/scripts/fairplay-duel-maia.ts 4 > $S/out/bank2-maia.log 2>&1
for i in 0 1 2 3; do npx tsx packages/sim/scripts/fairplay-duel-deep.ts $i 4 > $S/out/bank2-deep$i.log 2>&1 & done; wait
npx tsx packages/sim/scripts/fairplay-duel-deep.ts pack
echo bank2 done
