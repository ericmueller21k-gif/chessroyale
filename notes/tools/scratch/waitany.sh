# waitany.sh pr:sha ... : waits until each has its e2e "result" and "check" done, prints the first that is; loops until one is done
R=repos/ericmueller21k-gif/chessroyale; T=/tmp/claude-0/s/881837694579/scratchpad/notes/notes/tools
for i in $(seq 1 230); do for x in "$@"; do n=${x%%:*}; s=${x##*:}
r=$(gh api "$R/commits/$s/check-runs?per_page=100&check_name=result" --jq '[.check_runs[]|select(.conclusion!="cancelled")][0]|"\(.status)/\(.conclusion)"' 2>/dev/null)
c=$(gh api "$R/commits/$s/check-runs?per_page=100&check_name=check" --jq '[.check_runs[]|select(.conclusion!="cancelled")][0]|"\(.status)/\(.conclusion)"' 2>/dev/null)
case "$r$c" in completed/*completed/*|*failure*) echo "#$n result=$r check=$c"; bash $T/judge.sh $n $s 2>&1 | tail -3; exit 0;; esac; done; sleep 30; done; echo timeout
