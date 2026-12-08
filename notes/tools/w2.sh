# (Dec 8: a cancelled run, e.g. replaced by the full-e2e label's run, no longer counts as done.)
# usage: w2.sh <label> <sha>: waits until check and e2e on sha have both completed, then sums the e2e summaries (retrying 503s)
L=$1; sha=$2; S=/tmp/claude-0/-home-user-chessroyale/37426f64-a77b-5541-afaa-1847c6a1f530/scratchpad
for i in $(seq 1 115); do
  n=$(gh api "repos/ericmueller21k-gif/chessroyale/actions/runs?head_sha=$sha" --jq '[.workflow_runs[]|select((.name=="e2e" or .name=="check") and .status=="completed" and .conclusion!="cancelled")]|length' 2>/dev/null)
  m=$(gh api "repos/ericmueller21k-gif/chessroyale/actions/runs?head_sha=$sha" --jq '[.workflow_runs[]|select((.name=="e2e" or .name=="check") and .status!="completed")]|length' 2>/dev/null)
  [ "${n:-0}" -ge 2 ] && [ "${m:-1}" -eq 0 ] && break; sleep 60; done
echo "$L $sha: $(gh api "repos/ericmueller21k-gif/chessroyale/actions/runs?head_sha=$sha" --jq '[.workflow_runs[]|"\(.name)=\(.conclusion)"]|join(" ")')"
for t in 1 2 3; do sh $S/flaky.sh $sha > $S/fl-$L.txt 2>&1; grep -q "503" $S/fl-$L.txt || break; sleep 30; done; tail -4 $S/fl-$L.txt
