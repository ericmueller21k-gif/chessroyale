#!/bin/bash
# run.sh <main|branch> <tag> : serve that build, trace home + party reload at 4x, print the longest tasks
S=/tmp/claude-0/s/437297285160/scratchpad; T=$S/trace
cd /home/user/chessroyale
rm -rf packages/app/dist && cp -r $S/dist-$1 packages/app/dist
CPU=4 TRACE_OUT=$T/out/$1-$2 E2E_PREBUILT=1 E2E_PORT=8851 npx playwright test -c $T/pw.config.ts --project phone -g "home showing|reload in the party queue" --trace off > $T/out/$1-$2.log 2>&1
tail -3 $T/out/$1-$2.log | head -2
for f in $T/out/$1-$2-*.json; do node $T/matchpath.mjs $f; done
