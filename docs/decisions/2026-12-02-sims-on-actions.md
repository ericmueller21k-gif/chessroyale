# Sims run on GitHub's runners, sharded (Dec 2, 2026)

Eric, Dec 2: "One machine? Don't we have 40 on GitHub ... has this been stalling us?" Sims now run on `.github/workflows/batch.yml`
(by hand only), 40 runners and 4 shards a runner by default; `docs/areas/ops.md`, "Batch jobs on GitHub Actions".

Calls made:
- The duel sim seeds each career by its pool and place, so shards merge into exactly one box's report. Its numbers moved once with
  this (another random draw, the same model); `reports/fairplay-duel.md` takes them at its next run.
- The merge replays every career, which is cheap, and ships only scores, so artifacts stay small (about 100 kB a shard).
- `playtest` doesn't shard yet: it runs whole on one runner.
