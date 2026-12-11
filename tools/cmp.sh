#!/bin/bash
# cmp.sh : hash every export and every animation's frames, on main (worktree) and now, forward and reverse; compare
H=/tmp/claude-0/s/437297285160/scratchpad/hash
cd /home/user/chessroyale; export ALIAS="$(cat $H/alias.json)"
M=/tmp/claude-0/s/437297285160/scratchpad/main-wt
if [ ! -f $H/main3-fwd.json ]; then ROOT=$M npx tsx $H/art-hash.mts $H/main3-fwd.json > /dev/null 2>&1 & ROOT=$M npx tsx $H/art-hash.mts $H/main3-rev.json reverse > /dev/null 2>&1; wait; fi
npx tsx $H/art-hash.mts $H/now-fwd.json > /dev/null 2>$H/err-fwd.txt & npx tsx $H/art-hash.mts $H/now-rev.json reverse > /dev/null 2>$H/err-rev.txt; wait
cat $H/err-fwd.txt $H/err-rev.txt | grep -i error | head -3
python3 - <<'PY'
import json
H="/tmp/claude-0/s/437297285160/scratchpad/hash/"
for d in ("fwd","rev"):
    a=json.load(open(H+"main3-"+d+".json")); b=json.load(open(H+"now-"+d+".json"))
    diff=[k for k in a if a[k]!=b.get(k)]; new=[k for k in b if k not in a]
    print(d, "keys", len(b), "anims", sum(":anim:" in k for k in b), "changed:", diff[:20], "new:", new[:10])
PY
