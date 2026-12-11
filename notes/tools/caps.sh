#!/bin/sh
# Caps a PR body and its new decision notes before the PR is opened (pipeline audit Dec 7, Q1-Q2: CI warnings came after the writing
# and were ignored; 52 of 115 bodies over 40 lines, 78 of 150 notes over 200 words). Usage: caps.sh <body file> (run inside the
# branch's worktree). LONG=1 lets a body the director chose (full lane, audits) through. Exit 1 says what to move where.
body=$1; bad=0
l=$(wc -l < "$body"); w=$(wc -w < "$body")
echo "PR body: $l lines, $w words (cap 40 lines)"
if [ "$l" -gt 40 ] && [ "${LONG:-0}" != 1 ]; then echo "REFUSED: body over 40 lines. Move detail to the area page or the review/* branch, or run with LONG=1."; bad=1; fi
for f in $(git diff --name-only --diff-filter=A origin/main...HEAD -- 'docs/decisions/*.md'); do
  n=$(wc -w < "$f"); if [ "$n" -gt 250 ]; then echo "REFUSED: $f is $n words (cap 250; rules-common says about 120). Findings and test lists go on the area page or review/*."; bad=1; fi
done
# (Area pages: Dec 10 sweep, N2: with bodies and notes capped, the detail moved to the area pages; town-square.md reached 2,451 lines.)
for f in $(git diff --name-only origin/main...HEAD -- 'docs/areas/*.md'); do
  n=$(git diff --numstat origin/main...HEAD -- "$f" | awk '{print $1}')
  if [ "${n:-0}" -gt 30 ] && [ "${LONG:-0}" != 1 ]; then echo "REFUSED: $f gains $n lines (cap 30). Edit the page in place to today's behavior; design and history go in docs/ideas/ or docs/history/, or run with LONG=1."; bad=1; fi
done
exit $bad
