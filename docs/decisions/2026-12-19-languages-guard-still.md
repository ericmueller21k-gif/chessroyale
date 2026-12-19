# The languages guard measures with motion held still (Dec 19, 2026)

The languages guard (`e2e/languages.spec.ts`, Eric's Dec 18 rule) failed twice on #1559's run on `/handbook`: the rank emblems' loops
step a 48 px strip along their row, and the translated page was measured one frame further on than English (240 px against 192).
Its pages now load with reduced motion, which holds every loop on its first frame (`.re-art.re-loop` already does), so both are
measured at the same frame. Only how the guard measures changed; what it checks is the same. Director's call.
