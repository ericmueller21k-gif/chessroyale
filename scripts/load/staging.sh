#!/usr/bin/env bash
# The staging copy of HunChess, for load tests (never load-test production). See DEPLOY.md, "Load testing".
#
#   CLOUDFLARE_API_TOKEN=... scripts/load/staging.sh up            # D1 database, deploy, a stats key
#   scripts/load/staging.sh run 1000 [ramp-s] [session-s] [procs]  # the load test against it
#   scripts/load/staging.sh check [players] --yes                  # all of it in one go: up, run (1,000), down. Without --yes: what it costs
#   scripts/load/staging.sh down                                   # delete the Worker (and its Durable Objects) and the database
#
# Staging is `env.staging` in wrangler.jsonc: its own Worker (chessroyale-staging on workers.dev), Durable Objects
# and D1 database "hunchess-staging"; no engine server, no sign-in, the per-address rate limit off (LOAD_TEST).
set -euo pipefail
cd "$(dirname "$0")/../.."

# The one command for the day Eric says yes (Dec 23). It says what it costs and stops, unless it's given --yes. Staging is deleted however it
# ends: a failed deploy or run, or Ctrl-C.
if [ "${1:-}" = check ]; then
  n=1000
  yes=""
  for a in "${@:2}"; do
    case "$a" in
      --yes) yes=1 ;;
      *[!0-9]* | "") echo "check [players] --yes"; exit 1 ;;
      *) n=$((10#$a)) ;;
    esac
  done
  if [ "$n" -lt 1 ]; then echo "check [players] --yes"; exit 1; fi
  # (Dec 24's run of 1,000 was about 5 cents, nearly all of it rows written to D1, and it grows with the players: staging-1000-dec24.md.)
  echo "Makes a staging copy of the game on Cloudflare, sends it $n simulated players over 60 s (each stays up to 300 s), then deletes it."
  echo "Cost: about $(( (n * 5 + 999) / 1000 )) cent(s), or nothing while the month is inside the plan's included usage. The run takes about 6 minutes, plus about 4 for the deploy and its address. The live game isn't touched."
  if [ -z "$yes" ]; then echo "Nothing was started. Run it with --yes once Eric has said yes."; exit 0; fi
  : "${CLOUDFLARE_API_TOKEN:?Set CLOUDFLARE_API_TOKEN first (DEPLOY.md, Load testing)}"
  # (Once it's ending, another Ctrl-C can't leave staging up: this script ignores it, and the clean-up runs in a session of its own, which the
  # terminal's Ctrl-C doesn't reach (ignoring it isn't enough for wrangler: Node listens for it again as it starts). A Mac has no setsid:
  # there a second Ctrl-C can still cut a delete off. A clean-up that failed runs once more either way.)
  clean_up() { if command -v setsid >/dev/null; then setsid -w scripts/load/staging.sh down; else scripts/load/staging.sh down; fi; }
  trap 'trap "" INT TERM HUP; exit 130' INT TERM HUP
  trap 'code=$?; trap "" INT TERM HUP; trap - EXIT; clean_up || clean_up || code=1; exit $code' EXIT
  scripts/load/staging.sh up
  scripts/load/staging.sh run "$n" 60 300
  exit
fi
: "${CLOUDFLARE_API_TOKEN:?Set CLOUDFLARE_API_TOKEN to a token with Workers Scripts, D1 and Account Analytics edit rights (DEPLOY.md, Load testing)}"
CFG=wrangler.staging.jsonc
STATE=.wrangler/staging.env
WORKER=chessroyale-staging
mkdir -p .wrangler

# The HTTP status the address answers /api/status with ("000" for no answer), with the Access headers when they're set, as
# run.ts --access sends them. Redirects aren't followed, so an Access login page reads as 302.
status_of() {
  local h=()
  if [ -n "${CF_ACCESS_CLIENT_ID:-}" ] && [ -n "${CF_ACCESS_CLIENT_SECRET:-}" ]; then
    h=(-H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET")
  fi
  curl -s -o /dev/null --max-time 10 -w '%{http_code}' ${h[@]+"${h[@]}"} "$1/api/status" 2>/dev/null || true
}

# Waits until a new address answers steadily: 20 asks at once, every 5 s, all of them 200 for two minutes running (10 minutes at most). One
# 200 isn't enough: on Dec 24 about 2 in 100 asks still got Cloudflare's own 404 for a minute after it, and 48 of 1,000 players failed.
steady() {
  local good=0 codes
  for _ in $(seq 1 120); do
    codes=$(for _ in $(seq 1 20); do echo "$(status_of "$1")" & done; wait)
    if [ "$(grep -c '^200$' <<<"$codes")" = 20 ]; then good=$((good + 1)); else good=0; fi
    if [ "$good" -ge 24 ]; then return 0; fi
    sleep 5
  done
  return 1
}

# Whether the staging Worker is gone, by a positive sign only. The main check is wrangler saying it doesn't exist (the API's
# code 10007). When wrangler can't say (no network, a token without the right), the saved address must answer 404. A timeout,
# a DNS failure, a proxy's refusal or an Access login page proves nothing.
worker_gone() {
  local out
  if out=$(npx wrangler deployments list --name "$WORKER" 2>&1); then return 1; fi
  if grep -qE '\[code: 10007\]|Worker does not exist' <<<"$out"; then return 0; fi
  [ -n "${1:-}" ] && [ "$(status_of "$1")" = 404 ]
}

d1_id() {
  npx wrangler d1 list --json 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s).find(d=>d.name==="hunchess-staging");process.stdout.write(r?r.uuid:"")})'
}

case "${1:-}" in
  up)
    id=$(d1_id)
    if [ -z "$id" ]; then
      npx wrangler d1 create hunchess-staging >/dev/null
      id=$(d1_id)
    fi
    [ -n "$id" ] || { echo "Couldn't create the D1 database hunchess-staging"; exit 1; }
    # The staging config: wrangler.jsonc with the staging database's id (kept at the root so its paths still work).
    sed "s/STAGING_D1_ID/$id/" wrangler.jsonc > "$CFG"
    npm run build
    out=$(npx wrangler deploy -c "$CFG" --env staging 2>&1 | tee /dev/stderr)
    url=$(grep -oE 'https://chessroyale-staging\.[a-z0-9-]+\.workers\.dev' <<<"$out" | head -1)
    [ -n "$url" ] || { echo "Deployed, but no workers.dev address in the output"; exit 1; }
    key=$(node -e 'process.stdout.write(require("crypto").randomBytes(16).toString("hex"))')
    printf '%s' "$key" | npx wrangler secret put OPS_STATS -c "$CFG" --env staging >/dev/null
    printf 'STAGING_URL=%s\nSTAGING_KEY=%s\n' "$url" "$key" > "$STATE"
    echo "Deployed. Waiting for the address to answer steadily (two minutes at least)."
    steady "$url" || { echo "$url doesn't answer steadily from here"; exit 1; }
    echo "Staging is up at $url"
    ;;
  run)
    # shellcheck disable=SC1090
    source "$STATE"
    n=${2:-1000}
    ramp=${3:-60}
    session=${4:-300}
    procs=${5:-$(( (n + 1499) / 1500 ))}
    access=()
    if [ -n "${CF_ACCESS_CLIENT_ID:-}" ]; then access=(--access); fi
    # (Each run's report is named for its date and time, so a run never writes over an older report of the same size.)
    name="staging-$n-$(date -u +%Y%m%d-%H%M)"
    npx tsx scripts/load/run.ts --url "$STAGING_URL" --players "$n" --ramp "$ramp" --session "$session" --procs "$procs" \
      --home 10 --ops-key "$STAGING_KEY" --name "$name" "${access[@]}"
    echo "Report: reports/load/$name.md"
    ;;
  down)
    url=""
    if [ -f "$STATE" ]; then
      # shellcheck disable=SC1090
      source "$STATE"
      url=$STAGING_URL
    fi
    # (The Worker by its staging config, or by its name when the config is gone, e.g. after a restart. wrangler delete can fail
    # when there's nothing left to delete, or print an error after the Worker is gone (listing KV namespaces the token can't
    # read), so what's checked below is whether the Worker and the database are really gone.)
    if [ -f "$CFG" ]; then
      npx wrangler delete -c "$CFG" --env staging --force || true
    else
      npx wrangler delete --name "$WORKER" --force || true
    fi
    npx wrangler d1 delete hunchess-staging -y || true
    left=()
    gone=""
    for _ in 1 2 3 4 5 6; do
      if worker_gone "$url"; then gone=1; break; fi
      sleep 5
    done
    if [ -z "$gone" ] && [ -n "$url" ]; then left+=("the Worker $WORKER isn't shown gone: wrangler still lists it or couldn't say, and $url didn't answer 404")
    elif [ -z "$gone" ]; then left+=("the Worker $WORKER isn't shown gone: wrangler still lists it or couldn't say, and there's no saved address ($STATE) to try"); fi
    dbs=$(npx wrangler d1 list --json 2>/dev/null) || dbs=""
    if [ -z "$dbs" ]; then left+=("D1's databases couldn't be listed, so the database couldn't be checked")
    elif grep -q '"hunchess-staging"' <<<"$dbs"; then left+=("the D1 database hunchess-staging is still listed"); fi
    if [ ${#left[@]} -gt 0 ]; then
      printf 'Staging NOT fully deleted: %s.\n' "${left[@]}"
      echo "Run it again, or delete it in the Cloudflare dashboard. $STATE and $CFG are kept for that."
      exit 1
    fi
    rm -f "$STATE" "$CFG"
    echo "Staging deleted and checked: the Worker and the database are gone."
    ;;
  *)
    sed -n '2,10p' "$0"
    exit 1
    ;;
esac
