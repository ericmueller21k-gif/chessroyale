# The judges' checks: three changes (Dec 31, 2026)

How they work now: `docs/areas/engine.md`, "many judges".

**1. A check also looks at moves the devices didn't list.** An audit, an answer checked alone and a dispute's verdict ask the engine server
for 3 moves of its own quick look too. They can score the job. They never blame: an honest device can leave a good move out, so strikes
compare the listed moves alone, whose searches are unchanged. The added search comes last, and a check goes on without it.

**2. An audit that's due anyway is asked at the first answer.** From a pair's second job together on, every agreed job is audited, so the
second answer has nothing to decide about asking. The moves are the same ones, no device is told, and a failed check strikes both.

**3. A third device that never answers a dispute** no longer leaves it without an outcome. After its minute the verdict's distance decides,
as it does with no third device.

**Measured, honest devices:** JOBS checked jobs (`judge-extra-moves.ts`), the same strikes with and without the added moves: none. In the
lobby's code on a test clock, mean wait for scores before and after all three: two computers 3.7 s and 4.4 s, two phones 4.2 s and 4.9 s, a
phone and a slow phone 9.2 s and 5.1 s. The added search costs about 0.7 s a check and no extra request on the day's count.
