**Close calls get their re-check from players' devices when the engine server can't**

**Lane: full** (`full-e2e`, an independent review after): it decides who's cut.

When the engine server was out of searches for the day, or silent, a lobby's close calls got no re-check. Now two players' devices make it.

- **Two devices, computers before phones.** Only numbers two give alike count; if they differ or one is late, a third is asked once.
- **Nobody re-checks a move they have a stake in:** never a device whose own pick is among the moves, the third included.
- **A re-check strikes nobody by itself.** Every one whose numbers are used goes on the replay queue under its own id, and 60 points or more off strikes the two who gave them.
- **Time:** over budget, asked at once; silent, beside the server after 5.5 s, and the server's answer still wins. It ends within 15 s of the round's start.
- **The quick numbers stand** with fewer than two such devices, no time left, one judge's answer alone, no replay queue, or in a friends' lobby.
- **A host scoring alone:** the round is scored on the numbers in hand, and a host that's fast enough does its own re-check from the next round.
- **Server up:** the path is as it was. No cap raised, no engine server searches. Replays: up to 1,300 more a day at 1,000 daily players (1.2 hours of the host's one vCPU beside 7.8) and 6,000 at 10,000 (5.3 beside up to 11.6). One new setting, `deepFloorNodes` (400k).

**Players really in the top quarter who are cut** (`judge-cuts.ts people`, 3,000 matches of 50 v 50 on 60 positions, bots in the other seats, a phone in the pair):

| People | No re-check | Two devices, anyone | Two with no stake (this PR) | Re-checks made |
| ---: | ---: | ---: | ---: | ---: |
| 8 | 2.02% | 0.93% | 0.99% | 86% |
| 16 | 2.02% | 0.89% | 0.92% | 93% |
| 30 | 2.02% | 0.90% | 0.90% | 98% |
| 100 | 2.02% | 0.89% | 0.89% | 100% |

Known limit: an agreed lie under 60 points by two devices with no pick of their own there isn't struck, as with audits. Not measured: real phones' times in a live match.

**Player-visible:** fairer cuts on a day the server is out. No text or screen changes.

**Checks changed (none guards a rule in eric.md):** `judges.test.ts`, with no engine server or residents alone: the devices re-checked → the quick numbers stand (three tests). Removed: "an older app that sends no re-check… holds the round", as no re-check is asked there. New: `device-recheck.test.ts` (18; the review's lies fail on 23cc776d), the host alone in `lobby-do-judges.test.ts`, the app's answer, `againScores`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvg8FRUre8ehyCrp3K
