# Review: when an online match opens a review, and what a report does

Branch claude/fair-reviews, 500e16f139e3aae3f650188173c4594539fa6248 (78d009801 = part 1 alone). Read rules-common.md, docs/areas/fairplay.md, notes/pr-body-fair-reviews.md and notes/briefs/fair-reviews-build.md. Read-only on the author's branch; probes go on your own.
You haven't been told what the author or the director thinks of it. Look for:
1. The average: which matches count, the order and window, ties and late deep checks, a match rescored later, a player with fewer than 5; can one match alone ever open a review or a pool again, and can a real case no longer open one? `deep.fullScore` (8): is it right, and does it do what its note says?
2. The pool, the lock, the crowd's one look, linked accounts and the 14-day list: does any of them read a bar this changes?
3. Reports: a place per player and per reporter, the days, what a reporter learns from an answer (nothing), a report on yourself, on a guest, on a deleted account, many accounts on one player, one account on many; the case page and the admin list still show what a person needs.
4. Old cases at the moment of the deploy (`letGoOld`): who's let go, who isn't, twice at once, and what happens to a decision a person made.
5. D1: query counts on the schedule and at a match's end (the 120-call limit), query plans, and every changed check in the PR body: is any weaker than it was?
6. Public words: neutral, and true.
Findings by message to the director: must fix, should fix, nits, with file:line and how it fails; what a player could do with one goes only in the message. About an hour; don't wait for CI.
