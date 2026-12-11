#!/bin/bash
# entrance.sh <main|branch> : serve that build, time each boss's entrance at 4x
S=/tmp/claude-0/s/437297285160/scratchpad; T=$S/trace
cd /home/user/chessroyale
rm -rf packages/app/dist && cp -r $S/dist-$1 packages/app/dist
TAG=$1 CPU=4 E2E_PREBUILT=1 E2E_PORT=8851 npx playwright test entrance.spec.ts -c $T/pw.config.ts --project=phone --trace off > $T/out/entrance-$1.log 2>&1
tail -3 $T/out/entrance-$1.log | head -2
