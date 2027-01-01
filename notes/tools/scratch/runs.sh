R=repos/ericmueller21k-gif/chessroyale; N=/tmp/claude-0/s/881837694579/scratchpad/notes/notes/tools
for x in "$@"; do s=${x#*:}; echo "${x%%:*} $(gh api "$R/commits/$s/check-runs?per_page=100" --jq '[.check_runs[]|(.conclusion // .status)]|group_by(.)|map("\(.[0]):\(length)")|join(" ")') | $(bash $N/flaky.sh $s | grep -E "FLAKY|FAILED|artifacts|passed" | cut -c1-260 | tr '\n' ' ')"; done
