#!/bin/sh
# Usage: prep-pr.sh <branch>. Strips .pr-body.md (and .review-fixes.md/.done/.go/.mockup: handoff files never reach main), merges main, pushes; writes the body to $S/body-<branch>.md and prints the new head.
S=/tmp/claude-0/-home-user-chessroyale/37426f64-a77b-5541-afaa-1847c6a1f530/scratchpad
b=$1; w=$S/wt-$b
cd /home/user/chessroyale && git fetch -q origin "$b" main && rm -rf "$w" && git worktree prune && git worktree add -q "$w" "origin/$b" 2>/dev/null
cd "$w" && git checkout -q -B "$b" && git show HEAD:.pr-body.md | sed 's#session_01EKH5j59nMnRVnekEcuZbim#session_01JuCWRuPpvjpkJLcU3sM3cR#' > "$S/body-$(echo $b | tr / -).md"
sh "$S/dn/wt/notes/tools/caps.sh" "$S/body-$(echo $b | tr / -).md" || { cd /home/user/chessroyale && git worktree remove --force "$w"; exit 1; }
# (Every handoff marker at the root, by pattern, not a list: .done-mock, .done-r2 and .mock-ready slipped past the old list, Nov 26.)
# (Stills never reach main: rules-common says a stills/ branch; Nov 26 the director's briefs said review/ and 9 images merged.)
git cat-file -e HEAD:review 2>/dev/null && git rm -r -q review
# (Nor the director's notes: Dec 6-7, 22 files under notes/ reached main, 1.4 MB of stills; sweep Dec 10, Q1.)
git cat-file -e HEAD:notes 2>/dev/null && git rm -r -q notes
for f in $(git ls-tree --name-only HEAD | grep -E '^\.(pr-body\.md|review-fixes\.md|done.*|go|mock.*|question.*|ready.*)$'); do git rm -q "$f"; done
git commit -qm "Drop the PR body file

Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR"
if ! git merge -q --no-edit origin/main >/dev/null 2>&1; then echo "MERGE CONFLICT with main (nothing pushed past the body drop): $(git diff --name-only --diff-filter=U | tr '\n' ' ')"; git merge --abort; git push -q origin "$b"; cd /home/user/chessroyale && git worktree remove --force "$w"; exit 2; fi
git push -q origin "$b" && git rev-parse HEAD
cd /home/user/chessroyale && git worktree remove --force "$w"
