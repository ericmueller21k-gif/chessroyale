# Review: pricing during a deep check, and a queue that reads less (PR #1995)

Branch claude/anticheat-speed, 89db0b8f0. Read rules-common.md, docs/areas/fairplay.md (the deep check, the human-move check), docs/areas/ops.md. Read-only on the author's branch; push probes (tests that show a fault) to your own.
You haven't been told what the author or the director thinks of it. Look for:
1. Can a deep read's numbers differ in any way because other work ran in between (engine state, hash, levels, a restarted Maia, a side posted twice)?
2. Can a game be left unpriced, unread or charged with a failure that was ours; can the loop spin, stop for good, or hold a read past the server's own deadlines?
3. The bounded queries: the same games in the same order as before wherever fewer than 100 wait in a tier; what changes above that, and whether anyone at watch, in review or reported could then never be read. Ties, nulls, a tier outside 1 to 4.
4. The query plans on D1's SQLite, and the changed check in schema-fast.test.ts: is it really no weaker?
5. Two hosts or slots at once; the pause; a stop in the middle.
Findings by message to the director: must fix, should fix, nits, each with file:line and how it fails. Anything about how someone could use it goes only in the message. About 45 minutes; don't wait for CI.
