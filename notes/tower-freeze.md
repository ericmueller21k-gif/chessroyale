# The tower tutorial's 2-second freeze on CI (Dec 23): looked for, not found

**What happened.** Main's run 51347143936, shard 3, desktop, one machine. The tower's box rule ran twice there and the page stood still
in both: 2.06 s in the failed try (step `buy`, window just set to 1536 x 730) and 2.03 s in the retry (step `over`, just set to
900 x 700). Both came about 62.4 s after the page loaded, on the tutorial's second visit to the tower's lobby. No frame was drawn, and
the retry's trace shows the narrator's typing stopped too. The other test on that machine ran on.

**The probe.** Branch `claude/tower-freeze-probe` (never merged, no PR): the same main (78966f586), CI's image and its Chromium 141,
desktop, 2 workers. Ten machines a round.

| Round | Run | Walks | Longest hold, 50 to 75 s | Longest hold, any time after 6 s |
|---|---|---|---|---|
| 1, window changes | 51373027281 | 40 | 0.71 s | 0.89 s |
| 1, no window change, on the frozen run's clock | same | 40 | 0.45 s | 0.45 s |
| 2, window changes, on that clock, after four of the specs that ran before it (desktop) | 51375925789 | 50 | 0.56 s | 0.82 s |

130 walks on 20 machines, 0 freezes, every walk passed. 90 had the CPU profile and the browser's trace on from 50 s; 40 ran with
neither, so the tools didn't hide it every time. (The page's own stopwatch ran in all of them.)

**The three questions**
1. **What holds the page:** unknown. It never happened with the tools on, so nothing shows whether it was our code or the browser.
2. **The clock or the resize:** unknown. Both real freezes had both. Neither one, nor the two together, brings it about by itself.
3. **Could other screens meet it:** can't be answered without the cause.

**Ruled out as enough to cause it:** 62 s on the clock; a window change; the second lobby visit; four of the specs before it; CI's
Chromium; a slower processor (five of round 2's ten machines were the slowest kind seen, AMD EPYC 7763).
**Not tried:** the phone specs and the dungeon and board specs that ran earlier on that shard; that very machine.

**A guess, not a finding:** two holds of nearly the same length look more like something waiting out a fixed 2 s than like work,
which would vary. Both happening on one machine, and none on 20 others, points at that machine.

**What the probe did find:** the short holds (0.35 to 0.9 s) are the lobby's room being drawn, mostly right after a window change. In the
47 the reader broke down, 55% of the time is `drawImage` and 28% is the browser's own work. The room code is
`town/shops/ShopRoom.tsx`, so the town's shops share it. CI has no graphics chip, so these times say little about a player's device.

**If it comes back** (the director, Dec 23: yes): `claude/tower-box-flake` goes in with a note. A page that draws no frame for over 1 s during
a tutorial's walk is listed under Annotations on the run's page, with the step, the size and the time since load; the test still passes. Tried with
a forced 2 s hold: `cards at 1366 x 768: no frame for 2100 ms, 17.3 s after the page loaded`. A clean walk notes nothing.
`notes/tower-box-flake.patch` is the whole test change on top of `claude/tutorial-kit-2` (1bc0f68d4), ready for when #1720 is in.
