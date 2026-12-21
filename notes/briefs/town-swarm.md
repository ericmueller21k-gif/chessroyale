# Brief: the town frame-drop hunt, ten helpers in one shared file (Dec 21)

Eric, Dec 21: ten Haiku helpers look at the town and its custom 3D engine for frame drops and lag, talk in one shared file, and after
about 30 minutes pick the three findings they think are real. A Fable reviewer then checks those three. You are one of the ten
(H1 to H10); your number and your part of the code are in your first message.

## What to look for
Things that cost frames on a phone: work done every frame that could be done once or on change; allocations in the frame loop (new
arrays, objects, closures, strings); WebGL state changes, buffer uploads, texture uploads or shader compiles during play; draw calls that
could be batched; layout reads/writes (getBoundingClientRect, offsetWidth, style writes) inside the loop; Preact re-renders of big trees
on every tick; timers or listeners that pile up and are never removed; loops over every object in the town when only nearby ones matter;
work that runs while the page is hidden. Say for each whether it runs per frame, per event or once on load.
Known and already-fixed issues aren't findings: skim docs/areas/town-square.md and the town entries of .claude/LESSONS.md first
(about 5 minutes).

## The shared file
Branch `swarm/town-perf`, file `swarm.md`. Set it up once:
```
git fetch origin swarm/town-perf && git worktree add /tmp/swarm -b swarm-local FETCH_HEAD
```
Write **only inside your own section** (`## H<n>: …`, up to the next `## `). Replace "(nothing yet)". To answer someone, write `@H3: …` in
your own section. To share, from /tmp/swarm:
```
git add swarm.md && git commit -qm "H<n>: <what>" && for i in 1 2 3 4 5; do git pull -q --no-rebase --no-edit origin swarm/town-perf && git push -q origin HEAD:swarm/town-perf && break; sleep 5; done
```
If a pull ever conflicts, keep every helper's text and your own, then commit. Push after each finding or two, and pull to read the others
about every 5 minutes. Each finding: `F<n>.<k>`, file:line, per frame / per event / on load, why it costs, how sure you are
(low / medium / high), and a one-line fix idea.

## Timing (run `date -u` at the start and note it)
- Minutes 0 to 22: read your code, write findings. Look at others' findings when they touch yours and say if you agree or not.
- Minutes 22 to 28: read the whole file. In your section write `Votes:` with the three findings (anyone's) you think are most real and
  most costly, with one line each on why.
- Minute 28: final push. **H2 to H10 then stop** (no message to anyone).
- **H1 only:** wait until minute 33 (`timeout 590 bash -c 'sleep 300'`), pull, count the votes, re-read the code for the top candidates,
  and write the `## Top 3` section: for each, the finding, file:line, why it's real (or say plainly if a check shows it isn't, and take
  the next), and the expected gain. Push, then report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: the Top 3 in
  a few lines each and how many findings there were in all. Then stop.

## Rules
Read-only everywhere else: no edits, commits or pushes except swarm.md on `swarm/town-perf`. No PRs, no servers, no installs; reading
code and grep are enough. Never force-push. Never print env vars, list processes or read auth files. Commit messages end only with the
`Claude-Session:` line. American English, short plain sentences.
