#!/bin/bash
# judge.sh <pr> <sha>: prints whether it's mergeable on green with 0 flaky
R=ericmueller21k-gif/chessroyale; n=$1; sha=$2
read head st <<<"$(gh api repos/$R/pulls/$n --jq '"\(.head.sha) \(.mergeable_state)"')"
runs=$(gh api "repos/$R/actions/runs?head_sha=$sha" --jq '[.workflow_runs[]|"\(.name)=\(.conclusion)"]|join(" ")')
f=""; if [[ "$runs" == *"e2e=success"* ]]; then f=$(bash "$(dirname "$0")/flaky.sh" $sha 2>&1 | grep -E "FLAKY|FAILED|^\{" | cut -c1-200); fi
echo "#$n head_is_sha=$([ "$head" = "$sha" ] && echo y || echo n) state=$st runs: $runs"; [ -n "$f" ] && echo "$f"
