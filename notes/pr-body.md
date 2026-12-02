## Sims on GitHub Actions, sharded (ops lane; targeted lane: a CI workflow plus sim scripts, no game code)

Eric, Dec 2: "One machine? Don't we have 40 on GitHub". This adds `.github/workflows/batch.yml`, which runs only when started by hand.
Its inputs are the job (`fairplay-duel`, `squads`, `playtest` or a script path), the runners (default 40), shards per runner (4 for the
duel sim), the ref, the arguments and extra environment. Each runner uploads its shards, and `merge` writes the same report file the job
writes today, uploads it as the `report` artifact and puts its first lines and the timings on the run's page. The steps are in
`scripts/batch.sh`, which also runs locally.

- **Duel sim:** each career is seeded by its pool and place. `SHARD=i/N` scores its careers and `DUEL_MERGE` replays the careers and
  reads the scores back. Its numbers moved once with the new draw (the model is the same).
- **Squads sim:** `SHARD=i/N` plus `SQUADS_SIM_MERGE`, and results are now in lobby order. `playtest` runs whole on one runner.
- **Proof (fairplay-duel, 400 players × 30 games):** Actions took 7.2 min (40 runners × 4 shards, 10 to 14 s a shard; the merge took
  248 s). One box took 57.6 min. The merged report is **byte for byte** the one-box report, and it also matches at 20 players (4 shards)
  and for squads (4 lobbies, 2 shards). Runs 46787874271 (the merge ran out of memory on Node's default heap; one box does too at 400)
  and 46788488673 (green, with a 12 GB heap). The temporary push trigger is removed.
- Docs: `docs/areas/ops.md`, "Batch jobs on GitHub Actions" (how to dispatch and fetch the report over REST), one line in `CLAUDE.md`,
  and `docs/decisions/2026-12-02-sims-on-actions.md`. `e2e/areas.json`: batch.yml is under `none`.

Players see no change. Checks: none changed or removed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvyaiz3YQrnW7smmPx
