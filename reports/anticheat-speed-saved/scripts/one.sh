S=/tmp/claude-0/s/621062872155/scratchpad
until [ -f $S/bank2/packages/sim/data/.built ]; do sleep 10; done
cd /home/user/chessroyale; for i in 0 1 2 3; do npx tsx packages/sim/scripts/deep-one-search.ts $i 4 60 $S/out/one-$i.json > $S/out/one-$i.log 2>&1 & done; wait
