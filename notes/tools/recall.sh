#!/bin/sh
# recall.sh <regex>: everything Eric has said or we wrote down that matches, newest last.
# Run BEFORE answering any question about what Eric did, said, decided or still has to do.
# Searches: Eric's own messages in every transcript on this machine (+ ERIC_LOG, the saved copy of his words, when set),
# then the notes. Case-insensitive.
q="$1"; [ -z "$q" ] && { echo "usage: recall.sh <regex>"; exit 1; }
echo "== Eric's words =="
for t in /root/.claude/projects/*/*.jsonl; do
  timeout 120 python3 - "$t" "$q" <<'PY'
import json,re,sys
pat=re.compile(sys.argv[2],re.I)
for line in open(sys.argv[1],errors='ignore'):
    try: d=json.loads(line)
    except Exception: continue
    if d.get('type')!='user': continue
    c=d.get('message',{}).get('content')
    ts=[c] if isinstance(c,str) else [x.get('text','') for x in (c or []) if isinstance(x,dict) and x.get('type')=='text']
    for t in ts:
        if t.startswith(('This session is being continued','The built-in GitHub MCP')) or '<task-notification>' in t or '<wake' in t or 'SYSTEM NOTIFICATION' in t: continue
        if pat.search(t): print(d.get('timestamp','')[:16], t[:700].replace('\n',' '))
PY
done
[ -n "$ERIC_LOG" ] && [ -d "$ERIC_LOG" ] && grep -rihE "$q" "$ERIC_LOG" | tail -40
echo "== Notes =="
cd "$(dirname "$0")/.." && grep -niE "$q" ERIC-SETUP.md RULES.md STATUS.md STATUS-archive.md CHANGELOG.md 2>/dev/null | cut -c1-300 | tail -40
