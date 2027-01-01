# The case reader's people: what was only on that helper's machine (Jan 1)

Code: branch `claude/case-people`. Plans, sealed tables and the start script: `claude/case-people-plans`. The story, the costs and the handoff: `notes/anticheat/people.md`.

- `scripts/`: small tools used beside that branch. Run them from a checkout of it; some hold this machine's paths, to change first.
  - `nameless.mts`: makes a copy of the draw with a random number in place of each name, and puts it back. All 12 plans come out the same from it.
  - `lines.ts`, `open.ts`: open a run's sealed files into one list, and check them. `relock.mts`: gives an opened part to a new reader without scoring again.
  - `sealplan.mts`, `sealkey.mts`: seal a plan, or a backup of a key. `chk.mts`, `keptu.mts`, `strongc.mts`: counts (used tags, the kept 250, strong players).
- `results/`: part 1's honest counts for the ideas helper and helper A. Totals only.

- `marked.txt`: the random numbers of the players Lichess has marked, learn and choose, with the lookup date.
- `used-tags.txt`: short tags of players used in earlier tests, so that no one is drawn twice.

## The data (Eric said yes, Jan 1)
On `claude/case-people-plans`, in `packages/sim/data/anticheat-real-batch/draw/`. **Move this folder before that branch is deleted.**
- `people-learn-choose.json.gz`: the draw and marks, with a random number in place of each name. `people-exam.sealed`: the exam's half, for the director's key only.
- `part1-lines.jsonl.xz`: part 1's 3,000 scored sides, opened (run 53063231357).
- To cut more parts on a new machine: `nameless.mts put <that folder> packages/sim/data/anticheat-real/2026-06/people [the director's key]`, then `plan.ts cut` with `ANTICHEAT_MONTH=2026-06 HOLD=125`.

## Not here, still only on the helper's machine
- Names: the draw with usernames, Lichess's marks by username, and the month's scan. A new draw: `find.ts strong`, `find.ts rows`, `plan.ts people`, `plan.ts labels` (about an hour). It won't be the same people, as its secret order wasn't kept.
- The private key: the director holds a sealed backup.
