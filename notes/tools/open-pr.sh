#!/bin/sh
# Usage: open-pr.sh <branch> <body file> <title> [label]. The one way the director opens a PR (pipeline audit Dec 14, Q1: helpers now send
# the body in their report, not .pr-body.md, so PRs were opened by hand past prep-pr.sh and caps.sh). Runs caps.sh on the body and the
# branch's new decision notes (LONG=1 lets a full-lane body through, never a long note), then opens the PR as a draft, adds the label
# if given, and prints its number. Exit 1: caps refused it, nothing opened.
. "$(dirname "$0")/env.sh"
b=$1; body=$2; title=$3; label=$4
w=$S/wt-caps-$(echo "$b" | tr / -)
cd "$REPO" && git fetch -q origin "$b" main && rm -rf "$w" && git worktree prune && git worktree add -q "$w" "origin/$b" 2>/dev/null
cd "$w" && sh "$TOOLS/caps.sh" "$body"; ok=$?
cd "$REPO" && git worktree remove --force "$w"
[ "$ok" = 0 ] || exit 1
n=$(gh api -X POST repos/ericmueller21k-gif/chessroyale/pulls -f title="$title" -f head="$b" -f base=main -F draft=true -F body=@"$body" --jq .number) || exit 1
[ -n "$label" ] && gh api -X POST "repos/ericmueller21k-gif/chessroyale/issues/$n/labels" -f "labels[]=$label" >/dev/null
echo "$n"
