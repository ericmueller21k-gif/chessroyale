#!/bin/bash
# many.sh <month> <dir> <par> <startMB...>: 50 MB parts, a few at a time, each one saved when whole
m=$1 d=$2 p=$3; shift 3; mkdir -p $d
printf '%s\n' "$@" | xargs -P $p -I{} sh -c "[ -s $d/p{}.tsv ] || timeout 300 src/part.sh $m {} 50 $d/p{}.tsv"
