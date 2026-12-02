# Split town-street.spec.ts (Haiku-level job done by Opus, medium; ops lane, light lane)

`e2e/town-street.spec.ts` on the phone took 8.6 to 9.9 minutes in CI on Dec 2, over the 6-minute limit for one spec file, and it
sets the slowest shard (the flake study in #1146's PR body). Split it into two or three files by topic (keep every test and every
check as is, no new tests, no loosened waits), so CI's shards spread them. Update `e2e/areas.json` so the new files map to the same
area paths (a new file `areas.json` doesn't place fails `check`). Run each new file once locally on phone under the e2e lock and give
each file's time. Branch `claude/split-town-street` from origin/main. Typecheck. PR body to `notes/pr-body.md` (old file → new
files, each file's time, "no check changed"). Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`.
American English. Report in 2 lines.
