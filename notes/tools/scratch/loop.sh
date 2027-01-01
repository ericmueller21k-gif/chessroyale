cd /tmp/claude-0/s/881837694579/scratchpad/snowclock
E2E_PORT=8935 timeout 580 npx playwright test -c local141.config.ts --trace off --project=phone -g "QUEEN DOWN" --repeat-each 12 --workers 4 e2e/banner-time.spec.ts > ../bt-loop.log 2>&1
grep -E "banner-time: |passed|failed" ../bt-loop.log | cut -c1-200
