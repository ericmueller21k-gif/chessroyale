# waits until every check run of a sha is completed
while :; do n=$(gh api "repos/ericmueller21k-gif/chessroyale/commits/$1/check-runs?per_page=100" --jq '[.check_runs[]|select(.status!="completed")|select(.name|test("Workers Builds")|not)]|length' 2>/dev/null); [ "$n" = 0 ] && break; sleep 60; done; echo done
