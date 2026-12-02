# Sims and batch jobs on GitHub Actions, sharded (Opus, medium; ops lane; CI)

**Eric, Dec 2:** "One machine? Don't we have 40 on GitHub ... How do you keep forgetting this, has this been stalling us?" Today the fair
play sims ran 30-80 minutes each on one helper's box (and sample sizes were kept small to fit), several times a day.

Read `CLAUDE.md` ("Test lanes", CI), `docs/areas/ops.md` ("CI e2e"), `.github/workflows/check.yml` and `e2e.yml` (how runners set up Node
and Stockfish), and the sims: `packages/sim/scripts/fairplay-duel-sim.ts` (it already takes seeds and groups: `DUEL_ROWS`, kinds),
`npm run simulate`, `npm run sim:squads`. Branch `claude/sim-on-actions` from origin/main.

**Build one workflow, `.github/workflows/batch.yml`, run only by hand** (`workflow_dispatch`, never on push or PRs): inputs = which job
(`fairplay-duel`, `squads`, `playtest`, or a script path), the number of shards (default 40), the git ref to run, and extra env. Each
shard runs its slice (people/careers split by index, or seeds), uploads its partial results as an artifact; a final job merges them into
the same report file the job writes today and uploads it (and a short summary to the run's page). Add the small sharding hooks the sims
need (e.g. `SHARD=i/N`), merging must give the same report as one box would for the same seed set (prove it on a small run). Document how
a helper dispatches it with `gh api -X POST repos/<owner>/<repo>/actions/workflows/batch.yml/dispatches` and fetches the artifact
(REST only), in `docs/areas/ops.md` and one line in `CLAUDE.md`'s commands block.

Prove it: one real dispatch of the fairplay-duel sim at 40 shards on your branch (dispatch works on a branch ref once the file is on
main; until then trigger it by pushing a throwaway test of it on your branch with a temporary `push` trigger you remove before the PR),
its time vs one box, and the merged report equal to a one-box run on a small seed set. Push; PR body to `notes/pr-body.md`. Don't open PRs
or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 5 lines.
