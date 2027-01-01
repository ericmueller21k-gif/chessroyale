# Review: the four reviewed anti-cheat pieces, joined

Read the top of `notes/briefs/rules-common.md` first, then CLAUDE.md on main ("Treat this repo as private"). Branch claude/anticheat-full-file at add33f1eeae5302315ca214177326af3467e7680. Each piece has had its own independent review already (the full-history check, quick moves, the 50 v 50 record, the 1 v 1 fixes). **Review only the joining**, about 30 minutes, no fuzz marathons.

1. Read `notes/patches/full-file/JOIN.md` and check every place it lists, against each parent: does the joined code keep what both sides meant? Git merged one meeting silently and wrong (the deep check's queue for a watched player's waiting games): look for others like it, where two pieces change the same level, queue, limit, setting, column or alert without a text clash.
2. An account moving through the states (none, watch, silent pool, lock, release, a review) with all four pieces on: can two pieces undo or double each other, hold an account twice, or release one that another piece just put there?
3. Stored data: migrations of all four on one filled database, in order, twice, and an undone deploy. Deletion and download cover the new columns.
4. The server's cost of one finished match with all four on: D1 rows and deep searches, against today's.
5. The checks changed, old to new: none lost in the join (compare test names with each parent).

Findings: on your own branch review/anticheat-join (file:line, the steps, what happens, how bad, smallest fix), failing probes beside them. Then tell the director (session_01JuCWRvS8s1R844zXALBNfq) and J1 (session_01JuCWRs3axvKCT5PbJUkcMH): SHIP, SHIP AFTER FIXES or NOT YET. Fix nothing on J1's branch.
