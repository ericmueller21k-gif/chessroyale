# merge-when-checked.sh <pr> <full sha>: e2e already judged by me; waits only for the final `check` job, then merges that exact head
R=repos/ericmueller21k-gif/chessroyale
for i in $(seq 1 110); do C=$(gh api "$R/commits/$2/check-runs?check_name=check" --jq '.check_runs[0].conclusion // "wait"' 2>/dev/null); [ "$C" = wait ] || [ -z "$C" ] || break; sleep 30; done
echo "check: $C"; [ "$C" = success ] || exit 1
gh api -X POST $R/pulls/$1/ccr/ready_for_review --silent; sleep 5
gh api -X PUT $R/pulls/$1/merge -f merge_method=merge -f sha=$2 --jq '"\(.merged) \(.sha)"'
