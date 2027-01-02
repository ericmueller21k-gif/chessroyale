# Fair play's picks are stored a round at a time (Jan 2, 2027)

The worry: a 50 v 50 of 100 people could outgrow what one stored value may be. Measured through the real lobby, at its longest:

- **The biggest value was "fair"** (everyone's picks): 660 KB in a usual 50 v 50, 947 KB with a restart, and 1.6 MB if nobody can score
  (all tied, so nobody is cut before the last cut). Raids reach about 740 KB, Classic 784 KB, Squads about 550 KB (estimated).
- **The limit is 8 MB, not 2.** Cloudflare's Limits page says so, and the runtime we run stored 7.9 MB and refused 8.4 MB. One other page of
  theirs still says 2 MB. So no match was at risk.

The call: each round's new picks are still stored as a value of their own (`fair:<count>`, 17 KB at most), so nothing grows with the match
and no round is written twice. Rows written while a match plays are the same. A lobby saved before this loads as it is and goes on in parts.

A refused store would be bad: it writes nothing, the lobby's alarm isn't set, and a restart goes back to the last good store. The guard,
`packages/server/test/lobby-save-size.test.ts`, keeps every value under 1.5 MB.
