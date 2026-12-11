#!/bin/bash
# watch-done.sh <branch>...: reports when any named branch has a .done
cd /home/user/chessroyale
while true; do
  for b in "$@"; do
    git fetch -q origin "$b" 2>/dev/null && git show "origin/$b:.done" >/dev/null 2>&1 && { echo "DONE $b $(git rev-parse --short origin/$b)"; exit 0; }
  done
  sleep 60
done
