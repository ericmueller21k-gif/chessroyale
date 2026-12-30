#!/bin/bash
# keep.sh <folder> <name>: the run's pictures and log onto the never-merged branch stills/other-browsers (read with git).
set -e; from=$(cd "$1" && pwd); d=$(mktemp -d)
for i in 1 2 3 4 5 6; do
  rm -rf "$d/r"; git clone -q --depth 1 --branch stills/other-browsers "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}" "$d/r"
  mkdir -p "$d/r/stills"; rm -rf "$d/r/stills/$2"; cp -R "$from" "$d/r/stills/$2"
  (cd "$d/r" && git add -A && git -c user.name=ob -c user.email=ob@users.noreply.github.com commit -qm "$2, run $GITHUB_RUN_NUMBER" && git push -q origin HEAD:stills/other-browsers) && exit 0; sleep $((i * 4))
done; exit 1
