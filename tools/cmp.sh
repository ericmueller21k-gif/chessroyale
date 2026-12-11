#!/bin/bash
S=/tmp/claude-0/s/934019466721/scratchpad; N=${1:-3}; TAGS=${TAGS:-main branch sfr sfrbr}
cd /home/user/chessroyale
for i in $(seq 1 $N); do for tag in $TAGS; do
  rm -rf packages/app/dist && cp -r $S/dist-$tag packages/app/dist
  TRACE_OUT=$S/trace/c-$tag$i CPU=4 E2E_PREBUILT=1 E2E_PORT=8861 npx playwright test -c $S/trace/pw.config.ts --project phone --reporter line > $S/run-c-$tag$i.log 2>&1 || echo "$tag$i FAILED"
  for n in first turn; do node $S/tools/sum.mjs $S/trace/c-$tag$i-$n-4x.json; done
done; done
