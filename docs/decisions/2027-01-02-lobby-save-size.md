# A lobby's saved copy fits, however long the match (Jan 2, 2027)

A lobby saves each part of itself as one stored value, and everyone's fair play picks grow with the match. An old estimate had a 50 v 50 of 100 people
passing 2 MB, the limit we thought one value had.

**Measured** through the real lobby and the Durable Object's own `store` (KB of 1,024, the biggest value):

- A usual 50 v 50 of 100 people: 660. With "start over" after the first cut: 947.
- The longest there can be (nobody able to score, so nobody is cut before the last cut; 5,636 picks): 1,600.
- A raid of 50: 737. Classic, 64 people: up to 784.

**The limit** is 8 MB for key and value together (Cloudflare's Limits page, which its other pages call the source of truth; the runtime in our packages stored 7.9 MB
and refused 8.4). One of their pages still says 2 MB. The longest match fits under both.

**Decision.** Nothing stored changes. `packages/server/test/lobby-save-size.test.ts` plays the longest match and fails if any value passes 4 MB. A change that saves the
picks a round at a time is built and tested on `claude/lobby-save-size` (28c6ba96f), for the day matches get longer.
