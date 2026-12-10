#!/bin/sh
# Runs one helper headless on the Claude API credits (the key in BOSS_LINES_API_KEY), never on the weekly plan usage.
# Usage (from the repo checkout, on the branch to work on): sh api-helper.sh <prompt file> <log file>
# Eric's rule (Dec 10): every API run is Fable on medium with a $15 cap. Fixed here, not arguments.
# The helper may read and edit files and run npm, npx, node, git, ls and mkdir; nothing else. It never sees this session's own login.
P="$1"; B=15; L="${2:-/tmp/api-helper.log}"
mkdir -p /tmp/api-home && cp -n ~/.gitconfig /tmp/api-home/.gitconfig 2>/dev/null
env -i PATH="$PATH" HOME=/tmp/api-home TERM=dumb \
  HTTPS_PROXY="$HTTPS_PROXY" https_proxy="$https_proxy" NO_PROXY="$NO_PROXY" no_proxy="$no_proxy" \
  NODE_EXTRA_CA_CERTS="$NODE_EXTRA_CA_CERTS" SSL_CERT_FILE="$SSL_CERT_FILE" GIT_SSL_CAINFO="$GIT_SSL_CAINFO" \
  GLOBAL_AGENT_HTTPS_PROXY="$GLOBAL_AGENT_HTTPS_PROXY" npm_config_https_proxy="$npm_config_https_proxy" \
  ANTHROPIC_API_KEY="$BOSS_LINES_API_KEY" \
  claude -p "$(cat "$P")" --model claude-fable-5-2 --effort medium --max-budget-usd "$B" \
    --permission-mode acceptEdits --allowedTools Read Glob Grep Edit Write "Bash(npm ci)" "Bash(npm run *)" "Bash(npm test *)" \
    "Bash(npx *)" "Bash(node *)" "Bash(git *)" "Bash(ls *)" "Bash(mkdir *)" \
    --output-format stream-json --verbose > "$L" 2>&1
python3 - "$L" <<'PY'
import sys, json
for line in open(sys.argv[1]):
    try: d = json.loads(line)
    except Exception: continue
    if d.get("type") == "result":
        print("RESULT:", d.get("subtype"), "| cost USD", round(d.get("total_cost_usd") or 0, 2), "| turns", d.get("num_turns"))
        print(d.get("result", ""))
PY
