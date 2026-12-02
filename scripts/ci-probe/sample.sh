#!/bin/bash
# Every 0.5 s: CPU % (of one core) for workerd, chrome, node; and every thread of workerd that is runnable or in the kernel (state:wchan).
tick=$(getconf CLK_TCK); declare -A last
while true; do
  now=$(date -u +%T.%N | cut -c1-12); w=0; c=0; n=0
  for p in $(ls /proc | grep -E '^[0-9]+$'); do
    read -r -a f < /proc/$p/stat 2>/dev/null || continue
    t=$(( ${f[13]} + ${f[14]} )); prev=${last[$p]:-$t}; last[$p]=$t; d=$((t - prev))
    case "$(cat /proc/$p/comm 2>/dev/null)" in workerd) w=$((w+d));; chrome*|headless*) c=$((c+d));; node) n=$((n+d));; esac
  done
  st=""; for p in $(pgrep -x workerd); do for t in /proc/$p/task/*; do s=$(awk '{print $3}' $t/stat 2>/dev/null); [ "$s" = S ] || st="$st ${t##*/}:$s:$(cat $t/wchan 2>/dev/null)"; done; done
  echo "$now workerd=$((w*200/tick)) chrome=$((c*200/tick)) node=$((n*200/tick)) load=$(cut -d' ' -f1 /proc/loadavg)$st"
  sleep 0.5
done
