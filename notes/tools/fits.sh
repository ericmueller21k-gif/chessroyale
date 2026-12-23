#!/bin/bash
# Usage: fits.sh <branch>:<full sha> ... Does each still merge into main? Fetches first, and says MISSING when the sha isn't here. (Dec 23: a
# sha never fetched read as "no conflicts", because the error was thrown away and the count of CONFLICT lines was 0.)
cd /home/user/chessroyale || exit 1
git fetch -q origin main || exit 1
bad=0
for x in "$@"; do
  b=${x%%:*}; s=${x##*:}
  git fetch -q origin "$b" 2>/dev/null
  if ! git cat-file -e "$s^{commit}" 2>/dev/null; then echo "$b $s: MISSING, not checked"; bad=1; continue; fi
  head=$(git rev-parse FETCH_HEAD); [ "$head" = "$s" ] || echo "$b: its head is $head, not $s"
  out=$(git merge-tree --write-tree origin/main "$s" 2>&1); r=$?
  if [ $r = 0 ]; then echo "$b ${s:0:9}: fits main $(git rev-parse --short origin/main)"; elif [ $r = 1 ]; then echo "$b ${s:0:9}: CONFLICT"; echo "$out" | grep CONFLICT; bad=1; else echo "$b ${s:0:9}: ERROR $out"; bad=1; fi
done
exit $bad
