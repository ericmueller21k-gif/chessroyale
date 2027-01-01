# usage: <pr>:<sha> ...   ends when any one has all shards and check done (the queued "result" job is ignored), or any failure
R=repos/ericmueller21k-gif/chessroyale
end=$(( $(date +%s) + 7100 ))
while [ $(date +%s) -lt $end ]; do
  hit=""
  for x in "$@"; do n=${x%%:*}; s=${x##*:}
    o=$(gh api "$R/commits/$s/check-runs?per_page=100" --jq '[.check_runs[]|select(.app.slug=="github-actions")|select(.name!="result")] | "\([.[]|select(.status!="completed")]|length) \([.[]|select(.conclusion=="failure" or .conclusion=="timed_out")]|length) \([.[]|select((.name|startswith("shard")) and .conclusion=="success")]|length) \([.[]|select(.name=="check")|.conclusion]|join(","))"' 2>/dev/null) || continue
    set -- "$@"; read open bad ok chk <<< "$o"
    if [ "${bad:-0}" -gt 0 ]; then echo "#$n $s FAILED ($o)"; hit=1
    elif [ "${open:-1}" = 0 ] && [ "${ok:-0}" -gt 0 ]; then echo "#$n $s DONE ($o)"; hit=1; fi
  done
  [ -n "$hit" ] && exit 0
  sleep 45
done; echo "time limit"
