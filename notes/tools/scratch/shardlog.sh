# shardlog.sh <job id> <dir>: the shard's log, cleaned, and its failures
R=repos/ericmueller21k-gif/chessroyale; mkdir -p $2
gh api $R/actions/jobs/$1/logs 2>/dev/null | sed -E 's/\x1b\[[0-9;]*m//g; s/^[0-9T:.-]+Z //' > $2/$1.txt
grep -E "✘.*›|^ *[0-9]+ (passed|failed|flaky|skipped)" $2/$1.txt | cut -c1-260
for N in $(grep -nE "^ *[0-9]+\) \[" $2/$1.txt | cut -d: -f1); do sed -n "${N},$((N+${3:-40}))p" $2/$1.txt | cut -c1-330; echo -----; done
