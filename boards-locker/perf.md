# The Christmas Board's twinkle: what it costs (Dec 19)

The slowed phone (CPU 4x), the long boss battle `@perf` test (e2e/perf.spec.ts's first), with the Christmas Board on. Late in the
match (120 plies): two runs with the twinkle, two with its layers hidden.

| | idle p95 | idle dropped | drag p95 | drag dropped | boss turn p95 | boss turn dropped | layouts/s at rest |
| --- | --- | --- | --- | --- | --- | --- | --- |
| twinkle on, run 1 | 16.7 ms | 0 of 90 | 16.8 ms | 0 of 124 | 33.4 ms | 8 of 96 | 1, 1, 1, 1, 4 |
| twinkle on, run 2 | 16.8 ms | 1 of 90 | 16.7 ms | 0 of 124 | 33.2 ms | 6 of 108 | 1, 1, 1, 1, 4 |
| twinkle off, run 1 | 16.8 ms | 0 of 90 | 16.7 ms | 0 of 123 | 16.8 ms | 4 of 104 | 1, 1, 1, 1, 1 |
| twinkle off, run 2 | 16.7 ms | 0 of 90 | 16.8 ms | 0 of 124 | 33.3 ms | 8 of 103 | 1, 1, 1, 1, 3 |

The boss's turn varies run to run either way (the engine's move). At rest on a boss battle, unthrottled, 5 s each, two tries:

| | style recalcs/s | layouts/s | main-thread ms/s | twinkle animations |
| --- | --- | --- | --- | --- |
| on | 60.4, 61.2 | 1.2, 1.2 | 61, 50 | both running |
| off | 60.8, 60.6 | 1.2, 1.4 | 58, 66 | none |

(The boss screen recalcs style about 60 times a second on its own, for his sprite.) No difference beyond noise: the twinkle's opacity
runs on the compositor.
