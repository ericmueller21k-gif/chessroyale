#!/bin/bash
# Inside Playwright's image (Docker's defaults, as e2e.yml's shard): CI shard 3's files from main's run 46890373017, 2 workers, with the
# server's answer time probed every 100 ms and CPU sampled every 0.5 s. Prints the stalls and what ran around them.
set -u
cd /w
out=${OUT_DIR:-/w/probe-out}; mkdir -p "$out"
node scripts/ci-probe/probe.mjs > "$out/probe.log" 2>&1 &
scripts/ci-probe/sample.sh > "$out/sample.log" 2>&1 &
(sleep 120; ps -eLo ni,cls,comm | grep -E "workerd|chrome|Viz|Compositor|Audio|node" | sort | uniq -c > "$out/nice.log") & E2E_PREBUILT=1 npx playwright test 'e2e/birdie-home\.spec\.ts$' 'e2e/boss-dock\.spec\.ts$' 'e2e/chandy-home\.spec\.ts$' 'e2e/folio\.spec\.ts$' 'e2e/live-window\.spec\.ts$' 'e2e/opening-animations\.spec\.ts$' 'e2e/piece-sounds\.spec\.ts$' 'e2e/town-chat\.spec\.ts$' 'e2e/town-street-load\.spec\.ts$' --grep-invert @perf --retries 0 --workers 2 --reporter=list 2>&1 | while IFS= read -r l; do printf '%s %s\n' "$(date -u +%T.%3N)" "$l"; done > "$out/run.log"
kill %1 %2 2>/dev/null
echo "== results"; grep -E "  (✓|✘)" "$out/run.log" | grep -c "✓"; grep -E "  ✘|recovered on attempt" "$out/run.log" | cut -c1-170
echo "== stalls over 1.5 s (start, ms)"; awk '$2=="slow" && $3>1500 {print substr($1,12,12), $3}' "$out/probe.log" | sort -k2 -nr | head -15
echo "== caps"; grep CapEff /proc/self/status; echo "== nice at 2 min"; cat "$out/nice.log"
