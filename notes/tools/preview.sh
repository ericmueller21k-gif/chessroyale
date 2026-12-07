#!/usr/bin/env bash
# Eric's preview copy: a branch deployed to its own Worker (chessroyale-preview on workers.dev), before its full tests, for him to try.
#   bash notes/tools/preview.sh <branch>        e.g. claude/town-engine-walls
# Its own Worker, Durable Objects and D1 "hunchess-preview" (from wrangler.jsonc's staging env, renamed); no sign-in (guests),
# no engine server, no residents' host, test switches on. Needs CLOUDFLARE_API_TOKEN in the environment (never printed).
# URL: https://chessroyale-preview.eric-mueller21k.workers.dev   Tear down: npx wrangler delete --name chessroyale-preview --force; npx wrangler d1 delete hunchess-preview -y
set -euo pipefail
B=${1:?branch}
S=/tmp/claude-0/-home-user-chessroyale/37426f64-a77b-5541-afaa-1847c6a1f530/scratchpad
W=$S/pv
cd /home/user/chessroyale
timeout 120 git fetch -q origin "$B"
SHA=$(git rev-parse FETCH_HEAD)
if [ -d "$W" ]; then (cd "$W" && git checkout -q --detach "$SHA"); else git worktree add -q --detach "$W" "$SHA"; fi
cd "$W"
npm ci > "$S/pv-ci.log" 2>&1
npm run build > "$S/pv-build.log" 2>&1
id=$(npx wrangler d1 list --json 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s).find(d=>d.name==="hunchess-preview");process.stdout.write(r?r.uuid:"")})')
[ -n "$id" ] || { npx wrangler d1 create hunchess-preview >/dev/null 2>&1; exec sh "$0" "$B"; }
sed -e "s/STAGING_D1_ID/$id/" -e 's/"hunchess-staging"/"hunchess-preview"/' -e 's/^    "staging": {/    "preview": {/' -e 's/"LOAD_TEST": "1", //' wrangler.jsonc > wrangler.preview.jsonc
timeout 600 npx wrangler deploy -c wrangler.preview.jsonc --env preview > "$S/pv-deploy.log" 2>&1
echo "preview of $B ($(git rev-parse --short HEAD)): https://chessroyale-preview.eric-mueller21k.workers.dev"
