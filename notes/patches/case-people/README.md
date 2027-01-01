# The case reader's people: what was only on that helper's machine (Jan 1)

Code: branch `claude/case-people`. Plans, sealed tables and the start script: `claude/case-people-plans`. The story, the costs and the handoff: `notes/anticheat/people.md`.

- `scripts/`: small tools used beside that branch. Run them from a checkout of it; some hold this machine's paths, to change first.
  - `nameless.mts`: makes a copy of the draw with a random number in place of each name, and puts it back. All 12 plans come out the same from it.
  - `lines.ts`, `open.ts`: open a run's sealed files into one list, and check them. `relock.mts`: gives an opened part to a new reader without scoring again.
  - `sealplan.mts`, `sealkey.mts`: seal a plan, or a backup of a key. `chk.mts`, `keptu.mts`, `strongc.mts`: counts (used tags, the kept 250, strong players).
- `results/`: part 1's honest counts for the ideas helper and helper A. Totals only.

## Not here, still only on the helper's machine
- The draw (who each random number is), Lichess's marks, the marked players' numbers, the used tags, the nameless copy, and part 1 opened.
- **Part 1** can be downloaded until Jan 4, 01:35Z from run 53063231357, by whoever holds a reader's key. After that, `people-go.sh a1 8 learn` scores it again (about 4 runner-hours).
- **The draw can't be made again the same:** its order came from a secret that wasn't kept. A new one: `find.ts strong`, `find.ts rows`, `plan.ts people`, `plan.ts labels` (about an hour here, then new plans). The plans already on GitHub still run without it.
- The private key: the director holds a sealed backup.
