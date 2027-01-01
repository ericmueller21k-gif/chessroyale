# The judges' checks: three changes (Dec 31, 2026)

How they work now: `docs/areas/engine.md`, "many judges".

**1. A check also looks at moves the devices didn't list.** An audit, an answer checked alone and a dispute's verdict ask the engine server
for 3 moves of its own quick look too. They can score the job. They never blame, as an honest device can leave a good move out: strikes
compare the listed moves alone, searched as before. The added search goes once those are in and gets 2 s (`extraMs`), so it never holds
up another lobby's check; without its answer the check goes on.

**2. An audit that's due anyway is asked at the first answer.** From a pair's second job together on, every agreed job is
audited, so nothing waits on the second answer. The moves are the same ones and no device is told. Strikes aren't
exactly as before: both devices behind failed numbers get one.

**3. A third device that never answers a dispute** no longer leaves it without an outcome. After its minute the verdict decides, and
a strike needs the same margin with two answers as with one.

**Measured, honest devices:** over 1,200 jobs (`judge-extra-moves.ts`) the added moves changed no strike, and beat the devices' best in 14.
Mean wait for scores on a test clock, before and after all three: two computers 3.7 s and 4.4 s, two phones 4.2 s
and 4.9 s, a phone and a slow phone 9.2 s and 5.1 s.
