# AntiCheat: the delta 2 review's P1, m1 and n1 (Dec 2, 2026)

The #1139 delta 2 review. **P1:** every crowd match of a pooled player is queued for the deep re-check (`recordFairPlay`), as the sim and
the deep check assume. Quiet matches were never queued once the pooling's matches left the level's window, so no honest player was
released. The extra engine work stays within the day's search budget. **m1:** the one look waits until every one of their first
`release.lookAt` matches is deep-checked. It first runs the lock over those matches as the sim did: `playerLevel` over the first m at the
m-th match's time plus 1 ms, for each m. Then it runs `looksHuman`. **n1:** the pool tab's "Pooled by" says a person releases them past
the crowd's one look or after a second pooling. Calls made: the column says the same for a locked row and for 1 v 1's second pooling
within `againDays`, since neither is released on its own. When the last of the 20 finishes with no new deep result (its moves can't be
searched), the look waits for the player's next match. Running `relevel` there would also write a note to the log at every such run.
