#!/bin/sh
# Usage: wait-prs.sh <pr>... : every 60 s, reads each open PR's head; exits as soon as one head's CI has all completed (not seen before),
# printing the PR, head and any check not success/skipped. Seen heads: $S/seen-ci.txt. Also takes main:<sha>.
S=/tmp/claude-0/-home-user-chessroyale/37426f64-a77b-5541-afaa-1847c6a1f530/scratchpad
touch $S/seen-ci.txt
for i in $(seq 1 110); do
  for p in "$@"; do
    case "$p" in main:*) sha=${p#main:};; *) sha=$(gh api repos/ericmueller21k-gif/chessroyale/pulls/$p --jq 'select(.state=="open")|.head.sha' 2>/dev/null);; esac
    [ -z "$sha" ] && continue
    grep -qx "$sha" $S/seen-ci.txt && continue
    out=$(gh api "repos/ericmueller21k-gif/chessroyale/commits/$sha/check-runs?per_page=100" --jq '.check_runs[]|.name+" "+.status+" "+(.conclusion//"")' 2>/dev/null)
    runs=$(gh api "repos/ericmueller21k-gif/chessroyale/actions/runs?head_sha=$sha&per_page=50" --jq '[.workflow_runs[]|select(.status!="completed")]|length' 2>/dev/null)
    [ -z "$out" ] && continue
    echo "$out" | grep -qv " completed " && continue
    [ "$runs" != "0" ] && continue
    echo $sha >> $S/seen-ci.txt
    echo "CI DONE #$p ${sha}"; echo "$out" | grep -v -E " (success|skipped)$"; exit 0
  done
  sleep 60
done
echo TIMEOUT
