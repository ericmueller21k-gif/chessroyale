**Close calls get their re-check from players' devices when the engine server can't**

**Lane: full** (`full-e2e`, an independent review after): it decides who's cut.

When the engine server was out of searches for the day, or silent, a lobby's close calls got no re-check. Now players' devices make it.

- **Two devices, checked against each other.** Once a job is settled, two devices search its close calls again, computers before phones. Only numbers both give alike count. If they differ, or one is late, a third is asked once; a number no two give leaves the quick one, and the odd one out of three gets a strike.
- **Over budget:** asked at once, until the day is over. **Silent:** asked beside the server after 5.5 s, so no round passes the server's own 14 s; its answer wins if it comes.
- **Server up:** the path is as it was.
- **A host scoring alone** (fewer than two devices that can judge; the match already pays as a solo game) re-checks its own close calls.
- No cap raised, no new cost. One new setting, `deepFloorNodes` (400k), the least a device check searches.

**Who gets cut** (`judge-cuts.ts 600`, 600 matches of 100 players on 60 positions), players really in the top quarter:

| Re-check | Cut |
| --- | ---: |
| None (before, server out) | 1.70% |
| Two devices with a phone, 700k nodes (after) | 0.70% |
| Two computers, 2M nodes (after) | 0.63% |
| The engine server's own binary, 2M | 0.64% |

Not measured: a slow phone's floor (400k nodes), and real phones' times in a live match.

**Player-visible:** fairer cuts on a day the server is out. No text or screen changes.

**Checks changed (none guards a rule in eric.md):**
- judges "with only two devices and no engine server…": the job carried a re-check → it's re-checked once settled.
- judges "two judges agree; the engine server re-checks…": unanswered, the quick numbers stood → two devices are asked first.
- judges "residents alone…" (a person present, server down): best move the quick one → the re-checked one.
- judges "devices that re-check… an older app": sending none held the round `deepWaitMs` → at most a third device's time more, still no strike.
- judges "a late judge…" and judges-audit "an honest pair…": the devices now answer the re-check; what they check is the same.
- New: `device-recheck.test.ts` (up, over budget, silent, too few devices, a liar, junk, late), the host alone through the Durable Object, the app's answer, `againScores`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvg8FRUre8ehyCrp3K
