# sum-run.sh <MIN> <N list> <dirs...>: J2's script by kind, totals only
S=${EDGE_DIR:?the work folder}; MINN=$1; N=$2; shift 2
D=$S/sum/packages/sim/data/anticheat-real; rm -rf "$D"; mkdir -p "$D"
cd /home/user/chessroyale && FITS=$S/frozen.json MIN=$MINN FEWEST=${FEWEST:-30} SIDES_OUT=$D npx tsx packages/sim/scripts/anticheat-edge/read-edge.ts $S "$@" | grep written
cd $S/sum; for k in $(ls $D); do (ANTICHEAT_MONTH=$k FROZEN=$S/frozen.json ROWS_ALL=1 ROWS_OUT=$D/$k/rows.jsonl npx tsx packages/sim/scripts/anticheat-ideas/read.ts 30 > $D/$k/read.txt 2>&1; N=$N FROZEN=packages/sim/scripts/anticheat-sum/august.json npx tsx packages/sim/scripts/anticheat-sum/sum.ts $D/$k/rows.jsonl > $S/sum-$k.txt 2>&1) & done; wait
