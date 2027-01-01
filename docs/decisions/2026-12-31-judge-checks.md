# The judges' checks: three changes (Dec 31, 2026)

How they work now: `docs/areas/engine.md`, "many judges".

**1. A check also looks at moves the devices didn't list.** An audit, an answer checked alone and a dispute's verdict ask the engine server
for 3 moves of its own quick look too. They can score the job. They never blame, as an honest device can leave a good move out: strikes
compare the listed moves alone, searched as before. A check goes on if the added search gets no answer.

**2. An audit that's due anyway is asked at the first answer.** From a pair's second job together on, every agreed job is
audited, so nothing waits on the second answer. The moves are the same ones, no device is told, and a failed check strikes both.

**3. A third device that never answers a dispute** no longer leaves it without an outcome. After its minute the verdict's distance decides,
as it does with no third device.

**Measured, honest devices:** over 1,200 jobs (`judge-extra-moves.ts`) the added moves changed no strike, and beat the devices' best in 14.
The strike line (`soloBlame`) is unchanged; the director has its measurement.
Mean wait for scores in the lobby's code on a test clock, before and after all three: two computers 3.7 s and 4.4 s, two phones 4.2 s
and 4.9 s, a phone and a slow phone 9.2 s and 5.1 s. The added search takes about 0.7 s a check.
