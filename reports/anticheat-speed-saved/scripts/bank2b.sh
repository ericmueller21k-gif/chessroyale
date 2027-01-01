S=/tmp/claude-0/s/621062872155/scratchpad; cd $S/bank2
[ -f packages/sim/data/fairplay-bank.json.gz ] && npx tsx packages/sim/scripts/fairplay-bank.ts pack
npx tsx packages/sim/scripts/fairplay-duel-maia.ts 4 > $S/out/bank2-maia.log 2>&1
for i in 0 1 2 3; do npx tsx packages/sim/scripts/fairplay-duel-deep.ts $i 4 > $S/out/bank2-deep$i.log 2>&1 & done; wait
npx tsx packages/sim/scripts/fairplay-duel-deep.ts pack
echo bank2 done
