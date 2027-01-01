S=b963e368c9aaeb749c155d7584cc3a56784c1b33; R=ericmueller21k-gif/chessroyale
until [ "$(gh api "repos/$R/commits/$S/check-runs?per_page=100" --jq '[.check_runs[]|select(.status!="completed")]|length')" = 0 ]; do sleep 30; done
gh api "repos/$R/commits/$S/check-runs?per_page=100" --jq '[.check_runs[]|.conclusion]|group_by(.)|map("\(.[0]):\(length)")|join(" ")'
bash /tmp/claude-0/s/881837694579/scratchpad/notes/notes/tools/flaky.sh $S 2>/dev/null | tail -2
