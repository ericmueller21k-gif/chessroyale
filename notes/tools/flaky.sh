#!/bin/sh
# usage: flaky.sh <sha>: sums the e2e run's shard summaries (e2e-summary-N artifacts) on that sha: flaky and failed lists, then the counts.
sha=$1; S=${S:-/tmp/claude-0/s/240819860559/scratchpad}
r=$(gh api "repos/ericmueller21k-gif/chessroyale/actions/runs?head_sha=$sha" --jq '[.workflow_runs[]|select(.name=="e2e" and .conclusion!="cancelled")][0].id')
echo "run $r"
d=$S/flk-$sha; mkdir -p "$d"
ids=$(gh api "repos/ericmueller21k-gif/chessroyale/actions/runs/$r/artifacts?per_page=100" --jq '.artifacts[]|select(.name|startswith("e2e-summary"))|.id')
echo "artifacts $(echo "$ids" | grep -c .)"
for i in $ids; do gh api "repos/ericmueller21k-gif/chessroyale/actions/artifacts/$i/zip" > "$d/$i.zip" && unzip -o -q "$d/$i.zip" -d "$d"; done
python3 - "$d" <<'PY'
import json,glob,sys
t={"passed":0,"failed":0,"flaky":0,"skipped":0,"notRun":0}
for f in sorted(glob.glob(sys.argv[1]+"/shard-*.json")):
    j=json.load(open(f))
    for k in t: t[k]+=j["counts"].get(k,0)
    for x in j.get("flaky",[]): print("FLAKY",x)
    for x in j.get("failed",[]): print("FAILED",x)
print(t)
PY
