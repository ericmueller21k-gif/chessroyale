# usage: <run id> job:<job id>|failed
R=repos/ericmueller21k-gif/chessroyale
until [ "$(gh api $R/actions/runs/$1 --jq .status)" = completed ]; do sleep 30; done
case $2 in job:*) gh api -X POST $R/actions/jobs/${2#job:}/rerun --silent;; *) gh api -X POST $R/actions/runs/$1/rerun-failed-jobs --silent;; esac && echo "re-run asked $1 $2"
sleep 60
until [ "$(gh api $R/actions/runs/$1 --jq .status)" = completed ]; do sleep 60; done
gh api $R/actions/runs/$1 --jq '"attempt \(.run_attempt) \(.conclusion)"'
