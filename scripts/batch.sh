#!/usr/bin/env bash
# The batch workflow's two steps (.github/workflows/batch.yml; docs/areas/ops.md, "Batch jobs on GitHub Actions"). Runs locally too:
#
#   JOB=fairplay-duel ARGS="20 30" RUNNER=0 RUNNERS=1 PROCS=4 OUT=out scripts/batch.sh shard   # one runner's processes
#   JOB=fairplay-duel ARGS="20 30" SHARDS_DIR=out OUT=final scripts/batch.sh merge            # the report from every shard
#
# JOB: fairplay-duel, squads, playtest, or a script path (run with `npx tsx`, SHARD=i/N in its environment; each shard's changed
# reports/ files are kept, no merge). ARGS: the script's arguments. A runner plays PROCS shards side by side (the duel sim is one
# thread; a runner has 4 cores), shard RUNNER*PROCS+k of RUNNERS*PROCS.
set -euo pipefail
mode=${1:?shard or merge}
read -r -a args <<< "${ARGS:-}"

# A job's command, its shard-file variable and its merge variable (empty: the job doesn't shard, every shard runs it whole).
case "$JOB" in
  fairplay-duel) cmd=(npx tsx packages/sim/scripts/fairplay-duel-sim.ts); out_var=DUEL_SHARD_OUT; merge_var=DUEL_MERGE ;;
  squads) cmd=(npx tsx packages/sim/scripts/squads-sim.ts); out_var=SQUADS_SIM_SHARD_OUT; merge_var=SQUADS_SIM_MERGE ;;
  playtest) cmd=(npx tsx packages/sim/scripts/simulate.ts); out_var=; merge_var= ;;
  *.ts | *.mts | *.js | *.mjs)
    [ -f "$JOB" ] || { echo "::error::no script at $JOB"; exit 1; }
    cmd=(npx tsx "$JOB"); out_var=; merge_var= ;;
  *) echo "::error::unknown job '$JOB' (fairplay-duel, squads, playtest or a script path)"; exit 1 ;;
esac
mkdir -p "$OUT"
OUT=$(cd "$OUT" && pwd)
[ -z "${SHARDS_DIR:-}" ] || SHARDS_DIR=$(cd "$SHARDS_DIR" && pwd)

# (The reports a run wrote or changed, copied into $1 with their paths.)
keep_reports() {
  git ls-files -m -o --exclude-standard reports | while IFS= read -r f; do mkdir -p "$1/$(dirname "$f")"; cp "$f" "$1/$f"; done
}

if [ "$mode" = shard ]; then
  total=$(( RUNNERS * PROCS ))
  pids=()
  for k in $(seq 0 $(( PROCS - 1 ))); do
    i=$(( RUNNER * PROCS + k ))
    (
      start=$(date +%s)
      if [ -n "$out_var" ]; then env SHARD="$i/$total" "$out_var=$OUT/shard-$i.json" "${cmd[@]}" "${args[@]}"
      else env SHARD="$i/$total" "${cmd[@]}" "${args[@]}"
      fi > "$OUT/shard-$i.log" 2>&1
      echo $(( $(date +%s) - start )) > "$OUT/seconds-$i.txt"
    ) &
    pids+=($!)
  done
  status=0
  for p in "${pids[@]}"; do wait "$p" || status=1; done
  tail -n 3 "$OUT"/shard-*.log
  [ -n "$out_var" ] || keep_reports "$OUT/runner-$RUNNER"
  exit $status
fi

# merge
secs=$(cat "$SHARDS_DIR"/seconds-*.txt 2>/dev/null | sort -n)
n=$(printf '%s\n' "$secs" | grep -c . || true)
sum=$(printf '%s\n' "$secs" | awk '{s+=$1} END {print s+0}')
longest=$(printf '%s\n' "$secs" | tail -n 1)
mkdir -p "$OUT/logs"
cp "$SHARDS_DIR"/shard-*.log "$OUT/logs/" 2>/dev/null || true
merge_secs=0
if [ -n "$merge_var" ]; then
  start=$(date +%s)
  # (The merge holds every career, as one box does: 400 players need more than Node's default heap. A runner has 16 GB.)
  env NODE_OPTIONS="--max-old-space-size=${MERGE_HEAP_MB:-12288}" "$merge_var=$SHARDS_DIR" "${cmd[@]}" "${args[@]}" 2>&1 | tee "$OUT/merge.log"
  merge_secs=$(( $(date +%s) - start ))
  keep_reports "$OUT"
else
  # (Every shard ran the job whole: keep each runner's reports side by side.)
  cp -r "$SHARDS_DIR"/runner-* "$OUT/" 2>/dev/null || true
fi

summary=${GITHUB_STEP_SUMMARY:-/dev/stdout}
{
  echo "## Batch: $JOB ${ARGS:-}"
  echo
  echo "$n shards; the longest took ${longest:-?} s, all of them ${sum} s together (about what one process would take); the merge ${merge_secs} s."
  echo "The report and every shard's log are in the run's \`report\` artifact."
  echo
  for f in $(cd "$OUT" && find reports -type f -name '*.md' 2>/dev/null | sort); do
    echo "### $f (the first 40 lines)"
    echo
    head -n 40 "$OUT/$f"
    echo
  done
  if [ -f "$OUT/merge.log" ] && [ -z "$(cd "$OUT" && find reports -type f -name '*.md' 2>/dev/null)" ]; then
    echo '```'; tail -n 60 "$OUT/merge.log"; echo '```'
  fi
} >> "$summary"
