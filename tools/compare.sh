#!/bin/bash
# Alternates main and branch builds, N rounds: each round traces solo and boss once per build.
S=/tmp/claude-0/s/240555138388/scratchpad; N=${1:-3}
cd /home/user/chessroyale
for i in $(seq 1 $N); do
  for tag in main branch; do
    rm -rf packages/app/dist && cp -r $S/dist-$tag packages/app/dist
    TRACE_OUT=$S/trace/cmp-$tag$i CPU=4 E2E_PREBUILT=1 E2E_PORT=8853 npx playwright test -c $S/trace/pw.config.ts --project phone --reporter line > $S/run-cmp-$tag$i.log 2>&1 || echo "$tag$i FAILED"
    for n in solo boss; do node $S/tools/after-tap.mjs $S/trace/cmp-$tag$i-$n-4x.json || true; done
  done
done
