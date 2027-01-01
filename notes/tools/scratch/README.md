# The director's own scripts

Copied here Jan 1, so a wiped machine loses nothing. `runs.sh`, `waitfirst.sh`, `waitend.sh`, `shardlog.sh`, `merge-when-checked.sh`, `rerun-when-done.sh` watch and merge PRs; `addpage.py`, `part.py`, `held*.py` pull pages out of messages; `live-lang/` and `live*.cjs` look at the live site (keys come from the environment, never from a file); the rest are one-off picture and measuring scripts. `local.config.ts` runs e2e locally: copy it under a name of its own for each run.
