#!/bin/bash
# final.sh <label>: both versions at both guards on the games judged by now
cd "$(dirname "$0")/../../../.."; lab=$1
go() { # version plant guardname
  [ $1 = stored ] && X="STORED=1 SEAT=flat" || X="A=1"; [ $3 = final ] && G="GUARD_APART=1 GUARD_BAR=4" || G="A=1"
  rm -f ../hits-$lab-$1-$2-$3.jsonl
  env $X $G HITS=../hits-$lab-$1-$2-$3.jsonl ANTICHEAT_MONTH=2026-06 IDEAS_SET=${4:-checker} FROZEN=../frozen.json ALL=1 PLANT=$2 BAR_ONE=9 GUARD=4 PREPARED=4,8 DRAWS=0,1,2,3 npx tsx packages/sim/scripts/anticheat-ideas/read.ts > ../read-$lab-$1-$2-$3.txt 2>&1
}
go full sf16 final & go stored sf16 final & go stored sf16 old & wait
go full oldengine final & go stored oldengine final & go stored natural final & wait
go stored judge final & go full judge final & go full natural final & wait
for f in ../read-$lab-*.txt; do echo "## $f"; grep -E "clean players|bars, guard" $f | grep -E "clean players|^\| (today|refit\+move after), run" | cut -c1-235; done
