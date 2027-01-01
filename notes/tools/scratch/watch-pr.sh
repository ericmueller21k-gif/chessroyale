#!/bin/bash
# watch-pr.sh <pr> <sha>: until e2e+check complete on sha, or the head moves; then judge
R=repos/ericmueller21k-gif/chessroyale; T=/tmp/claude-0/s/881837694579/scratchpad/notes/notes/tools
while :; do
  h=$(gh api $R/pulls/$1 --jq .head.sha 2>/dev/null); [ -n "$h" ] && [ "$h" != "$2" ] && { echo "HEAD MOVED to $h"; exit 0; }
  o=$(gh api "$R/actions/runs?head_sha=$2" --jq '[.workflow_runs[]|select(.name=="e2e" or .name=="check")|.status]|join(" ")' 2>/dev/null)
  [ -n "$o" ] && [ -z "$(echo $o | tr ' ' '\n' | grep -v completed)" ] && break; sleep 60
done
bash $T/judge.sh $1 $2
