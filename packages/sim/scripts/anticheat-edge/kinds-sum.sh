# J2's sum read kind by kind (small kinds repeated to reach its 30 people; divide the counts). Usage: kinds-sum.sh <work dir, with the sum's branch checked out in its sum/ and read-edge.ts run with SIDES_OUT> <games, e.g. 10,20>
S=$1; D=$S/sum/packages/sim/data/anticheat-real; cd $S/sum
for k in $(ls $D | grep -v everybody); do (ANTICHEAT_MONTH=$k FROZEN=$S/frozen.json ROWS_ALL=1 ROWS_OUT=$D/$k/rows.jsonl npx tsx packages/sim/scripts/anticheat-ideas/read.ts 30 > $D/$k/read.txt 2>&1
n=$(wc -l < $D/$k/rows.jsonl); t=$(( (29 + n) / n )); rm -f $D/$k/many.jsonl; for i in $(seq $t); do cat $D/$k/rows.jsonl >> $D/$k/many.jsonl; done
DRAWS=0 N=$2 FROZEN=packages/sim/scripts/anticheat-sum/august.json timeout 100 npx tsx packages/sim/scripts/anticheat-sum/sum.ts $D/$k/many.jsonl > $S/sumk-$k.txt 2>&1
echo "$k: $n people, counts are times $t"; grep -E "^(10|20) GAMES|August's own bars|moves prepared:" $S/sumk-$k.txt | cut -c1-120) & done; wait
