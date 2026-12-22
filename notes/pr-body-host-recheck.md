**Close calls get their re-check from players' devices when the engine server can't**

**Lane: full** (`full-e2e`, an independent review after): it decides who's cut.

When the engine server was out of searches for the day, or silent, a lobby's close calls got no re-check. Now two players' devices make it.

- **Two devices, never a third.** Only numbers both give alike count. If one differs, is late (3.5 s), leaves or sends nothing usable, the quick numbers stand. No claimed speed or class raises a device's odds of being drawn.
- **Nobody re-checks a move they have a stake in:** never a device whose own pick is among the moves.
- **A re-check strikes nobody by itself.** Every one whose numbers are used goes on the replay queue under its own id, and 60 points or more off strikes the two who gave them.
- **Time:** over budget, asked at once; silent, beside the server 8.5 s after it was asked (its request gives up at 12 s), and the server's answer still wins. It adds at most 3.5 s and ends within 15 s of the round's start.
- **The quick numbers stand** with fewer than two such devices, no time left, one judge's answer alone, no replay queue, or in a friends' lobby.
- **A host scoring alone:** the round is scored on the numbers in hand, and a host that's fast enough does its own re-check from the next round.
- **Server up:** the path is as it was. No cap raised, no engine server searches. One new setting, `deepFloorNodes` (400k).

**Players really in the top quarter who are cut** (`judge-cuts.ts people`, 3,000 matches of 50 v 50 on 60 positions, bots in the other seats, a phone in the pair):

| People | No re-check | Two devices, anyone | Two with no stake (this PR) | Re-checks made |
| ---: | ---: | ---: | ---: | ---: |
| 8 | 2.02% | 0.93% | 0.99% | 86% |
| 16 | 2.02% | 0.89% | 0.92% | 93% |
| 30 | 2.02% | 0.90% | 0.90% | 98% |
| 100 | 2.02% | 0.89% | 0.89% | 100% |

**Replays:** about 1,300 more a day at 1,000 daily players (1.2 hours of the replays' one vCPU, beside 7.8 for the audits and about 6 for the residents) and 9,000 at 10,000 (8 hours, beside up to 11.6 and 6). At the top of that range it passes 24 hours a day, so **the engine host's size has to be settled before 10,000 daily players.**

**What stays, accepted for about half as many wrong cuts:** two friends who are both drawn decide a re-check (about 0.7% a re-check with 30 people, 7% with 10); a re-check is lost when one device is late; and an agreed lie under 60 points isn't struck, as with audits. The table is a best case: it assumes both devices always answer in time. How often real phones miss the 3.5 s isn't measured, and each miss leaves the quick numbers.

**Player-visible:** fairer cuts on a day the server is out. No text or screen changes.

**Checks changed (none guards a rule in eric.md):**
- `judges.test.ts`, no engine server or residents alone (three tests): the devices re-checked → the quick numbers stand. Removed: "an older app that sends no re-check… holds the round", as none is asked there. New: the host alone in `lobby-do-judges.test.ts`, the app's answer, `againScores`.
- `device-recheck.test.ts` (19 tests, all new in this PR) since the reviews: "silent: devices are asked beside it…" expects 10.5 s → 8.5 s; "computers before phones…" → two accounts claiming speed or "computer" are drawn no more often than any two; "a device that lies… a third settles it" → two that differ end it on the quick numbers; "junk… a third device is asked" → junk ends it; "a stake… the third included" → no device with a stake is asked. Removed: "one of the two late: a third is asked" and "a liar that waits… so a third is asked". Added: the honest device late and two friends in the lobby, where nothing they send changes a number; and a late alarm with the quick numbers settling late, where the devices are still asked.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvg8FRUre8ehyCrp3K
