#!/usr/bin/env bash
# The staging run of Dec 23: up, 1,000 players, the practice restore and its undo, down. Staging only, and only with Eric's yes to that run.
# Steps, times and what to do if it dies partway: staging-run.md.
# Pipe its output (… 2>&1 | tee log): staging.sh up writes to /dev/stderr, which would start a plain log file over.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=hunchess-staging
say() { printf '\n== %s %s\n' "$(date -u +%H:%M:%SZ)" "$*"; }
# Nothing of an earlier run may be there: what this script didn't make, it doesn't delete.
list=$(npx wrangler d1 list --json 2>/dev/null) || { echo "Can't list the databases: nothing started."; exit 1; }
if grep -q "\"$DB\"" <<<"$list"; then echo "$DB is already there: nothing started."; exit 1; fi
if w=$(npx wrangler deployments list --name chessroyale-staging 2>&1); then echo "chessroyale-staging is already there: nothing started."; exit 1
elif ! grep -qE '\[code: 10007\]|Worker does not exist' <<<"$w"; then echo "Can't tell whether chessroyale-staging is there: nothing started."; exit 1; fi

clean_up() { if command -v setsid >/dev/null; then setsid -w scripts/load/staging.sh down; else scripts/load/staging.sh down; fi; }
trap 'trap "" INT TERM HUP; exit 130' INT TERM HUP
trap 'code=$?; trap "" INT TERM HUP; trap - EXIT; say "down (the run ended with $code)"; clean_up || clean_up || code=1; say "end, code $code"; exit $code' EXIT

# Before each step that writes: the address is staging's, and the config's staging database is hunchess-staging and not the live one.
check() {
  grep -qE '^STAGING_URL=https://chessroyale-staging\.[a-z0-9-]+\.workers\.dev$' .wrangler/staging.env || { echo "The saved address isn't staging's"; return 1; }
  npx wrangler d1 list --json 2>/dev/null | node -e '
    const cfg=require("fs").readFileSync("wrangler.staging.jsonc","utf8"),l=JSON.parse(require("fs").readFileSync(0,"utf8"));
    const s=l.filter(d=>d.name==="hunchess-staging"),live=l.find(d=>d.name==="hunchess");
    const ok=s.length===1&&live&&s[0].uuid!==live.uuid&&new RegExp(`"database_name": "hunchess-staging", "database_id": "${s[0].uuid}"`).test(cfg);
    console.log(ok?"names checked: chessroyale-staging, hunchess-staging":"The staging database is not what it should be");process.exit(ok?0:1)'
}
say up; scripts/load/staging.sh up; check
url=$(sed -n 's/^STAGING_URL=//p' .wrangler/staging.env); up=""
for _ in $(seq 1 24); do st=$(curl -s -o /dev/null --max-time 10 -w '%{http_code}' "$url/api/status" || true); if [ "$st" = 200 ]; then up=1; break; fi; sleep 5; done
if [ -z "$up" ]; then echo "The staging address doesn't answer from here (last: $st)"; exit 1; fi; echo "staging answers 200"
say "1,000 players"; scripts/load/staging.sh run "${PLAYERS:-1000}" 60 300
say "the last matches settle"; sleep 60
T=$(date -u +%Y-%m-%dT%H:%M:%SZ); say "T = $T"; sleep 15
check; say "one guest, one game"; scripts/load/staging.sh run 1 1 60; sleep 15
# (No pipe hides a failure: pipefail. The line --confirm wants is the one restore-plan.ts phrase() makes.)
restore() { npx tsx scripts/restore-db.ts --db "$DB" "$@" 2>&1 | tee "$OUT"; }
OUT=$(mktemp)
say "dry run"; restore --at "$T"
iso=$(node -e 'process.stdout.write(new Date(process.argv[1]).toISOString())' "$T")
check; say "restore"; t0=$SECONDS; restore --at "$T" --go --confirm "restore $DB to $iso"; echo "took $((SECONDS - t0)) s"
undo=$(grep -oE 'bookmark [0-9a-f-]{59}' <<<"$(grep 'To undo' "$OUT" | tail -1)" | cut -d' ' -f2)
check; say "undo"; t0=$SECONDS; restore --bookmark "$undo" --go --confirm "restore $DB to ${undo: -6}"; echo "took $((SECONDS - t0)) s"
say "all steps done"
