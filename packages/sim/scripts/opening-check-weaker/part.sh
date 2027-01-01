#!/bin/bash
# part.sh <month> <startMB> <lenMB> <out>: one range of the month's file, cut at its first whole block
set -o pipefail
U=https://database.lichess.org/standard/lichess_db_standard_rated_$1.pgn.zst
a=$(( $2*1000000 )); b=$(( a+$3*1000000-1 ))
curl -sf --retry 3 -r $a-$b $U | python3 -I src/skip.py | ./src/ext > $4.tmp; mv $4.tmp $4
