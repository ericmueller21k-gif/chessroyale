# The judges: how the scoring devices are checked

Lane: `packages/server/src/lobby.ts` and `judges.ts`. How it works in full: `docs/areas/engine.md`, "many judges". Newest first.

## How it works
- Each board's moves are scored by two players' devices, whose answers must be identical. Every device runs the same engine build by node
  count, so a slow phone answers later and never differently.
- They disagree: a third device and our engine server decide who was off. A device struck twice is benched for the match.
- They agree: our engine server still checks a share of jobs, and every job of a pair that has scored together before.
- One answer alone never stands by itself while the engine server can check it.

## Dec 31: four changes (branch `claude/anticheat-judges`, in review, not live)
| Change | Why | Result |
|---|---|---|
| A device silent for its whole window is remembered and drawn last | rounds waited for it again and again | three devices: 4.1 to 3.6 s a round; no strikes, as a phone can be asleep |
| A check also looks at 3 moves the devices didn't list | a check should see more than it was handed | 1,200 honest jobs: no strike changed; it can only correct a score |
| An audit that's due anyway is asked at the first answer | the wait for the second answer decided nothing | phone with a slow phone: 9.2 to 5.1 s a round; same share audited |
| A dispute whose third device never answers still gets an outcome | every dispute should get an outcome | the engine server's verdict decides after a minute |

**Honest devices:** their distance from a check was measured over 1,200 jobs. The numbers are with the director, by message.
**Cost:** up to 25% more engine time a check, about $2.30 a month at 1,000 checks a day. No raised cap.

## What it still needs
- Before a strike for distance: our own host runs the devices' own build on that job again, at their node count. Honest devices match it
  exactly, so it tells a shallow search from a changed answer. Proposed Jan 1, not built.
- A deeper check doesn't settle it: searched four times as deep, most of the farthest honest jobs stay about as far. The distance is
  mostly the devices' short search in sharp positions, not the check's noise.
- 1 v 1: our own host scoring a few random moves again. Next job.

## Tried and dropped
- Scoring every listed move again with the added ones in one search: it changes the numbers blame reads. A separate search doesn't.
- Benching a silent device or noting it on its account: it would blame people whose phone went to sleep.

## The second review's fixes (claude/anticheat-judges 2b5688717, Jan 1, 05:07Z)
- **Gap left by naming the build:** a changed app can name no build, and then nothing it sends reaches its account; the match still benches it at 2 strikes. **Decided (director): yes, a follow-up once this has been live a few days and old tabs are gone: no judging jobs to a device that names no build, or another one.**
- **A cost for honest players:** when the day's checks are spent and nobody in a job is on our build, that job fails closed and its judges' results pay as a solo game's. It touches matches running when this deploys, later only when a deploy changes the engine build.
- **Boss moves have their own strike by numbers** (`bossServerScored`, lobby.ts, older than this branch): a boss move far worse than the other device's is noted on the account at once, without our own run. Look at it with the Squads follow-up.
- The host program is updated together with the server.
- **The fixes, checked: SHIP** (reviewer, review/anticheat-judges c1bfd236). One thing kept on purpose (director): with the day's checks spent AND open tabs older than a deploy that changed the judge's build, whole matches can pay as solo games (3 to 12 jobs, then judging stops) until the tabs load again. Letting those jobs pass would give a changed app a free day. **So a deploy that changes the judge's build goes out just after the checks reset, at UTC midnight (6 pm Central).** That line still has to go in docs/areas/ops.md.

