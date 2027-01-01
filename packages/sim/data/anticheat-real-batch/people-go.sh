#!/usr/bin/env bash
# people-go.sh <plan> <runners> <readers: learn|mixed|director|kept|v1|people> [script: score|fill|fill-ask]: starts one part of the case reader's people on GitHub's runners. From a checkout of this branch.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
T=packages/sim/data/anticheat-real-batch; name=$1 runners=$2 pub=$(tr -d '\n' < $T/people-pub-$3.txt)
sha=$(git rev-parse HEAD); [ -f $T/people-$name.json.gz ] || { echo "no plan $name"; exit 1; }
[ "$(git ls-remote origin claude/case-people-plans | cut -f1)" = "$sha" ] || { echo "push or pull this branch first"; exit 1; }
echo "$name on $runners runners at $sha"; [ -n "${DRY:-}" ] && exit 0
gh api -X POST repos/ericmueller21k-gif/chessroyale/actions/workflows/batch.yml/dispatches -f ref=main -f "inputs[job]=packages/sim/scripts/anticheat-people/${4:-score}.ts" -f "inputs[args]=$name" -f "inputs[ref]=$sha" -f "inputs[shards]=$runners" -f 'inputs[procs]=4' -f "inputs[env]=ANTICHEAT_MONTH=2026-06;PEOPLE_MINUTES=240;PEOPLE_PUB=$pub"
sleep 8
gh api 'repos/ericmueller21k-gif/chessroyale/actions/workflows/batch.yml/runs?event=workflow_dispatch&per_page=1' --jq '.workflow_runs[]|[.id,.status,.name]|@tsv'
