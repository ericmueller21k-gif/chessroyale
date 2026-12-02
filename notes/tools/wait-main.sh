#!/bin/sh
# Wait for main's own CI (the e2e and check workflows only, not batch runs dispatched on main), then the deploy.
# Usage: wait-main.sh <sha>. Prints each workflow's conclusion, FLAKY/failed shard tests, then the live version.
SHA=$1; R=ericmueller21k-gif/chessroyale
sleep 20
while :; do
  OUT=$(gh api "repos/$R/actions/runs?head_sha=$SHA&per_page=50" --jq '.workflow_runs[] | select(.name=="e2e" or .name=="check") | "\(.name) \(.status) \(.conclusion) \(.id)"' 2>/dev/null)
  N=$(echo "$OUT" | grep -c . ); DONE=$(echo "$OUT" | grep -c " completed ")
  [ "$N" -ge 2 ] && [ "$N" = "$DONE" ] && break
  sleep 60
done
echo "$OUT"
for id in $(echo "$OUT" | awk '$1=="e2e" && $3!="success" {print $4}'); do
  for J in $(gh api "repos/$R/actions/runs/$id/jobs?per_page=50" --jq '.jobs[] | select(.name|startswith("shard")) | .id'); do
    gh api repos/$R/actions/jobs/$J/logs 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g' | grep -E "flaky$|✘" | grep -v WebServer | cut -c30-200 | sed "s/^/$J /"
  done
done
sh "$(dirname "$0")/wait-version.sh" $(echo $SHA | cut -c1-8)
