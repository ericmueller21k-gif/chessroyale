# Split town-street.spec.ts (Dec 2, 2026)

- **Why:** on the phone in CI, `e2e/town-street.spec.ts` took 8.6 to 9.9 minutes, over the 6-minute limit for one file, and set the slowest shard (the flake study in #1146).
- **What:** three files by topic, every test and check as it was: `town-street.spec.ts` (the streets and places), `town-street-render.spec.ts` (the drawing) and `town-street-load.spec.ts` (the loading and the music).
- **Call:** each new file is listed wherever the old one was in `e2e/areas.json`, so a PR that ran the old file runs all three. `e2e/ci-timings.json` splits the old time by the local runs until main's next run measures them.
