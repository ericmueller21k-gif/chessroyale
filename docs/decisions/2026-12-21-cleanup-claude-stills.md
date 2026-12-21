# The branch cleanup covers claude/*-stills (Dec 21)

The bloat sweep (Dec 21) found 67 `claude/*-stills` branches the cleanup never matched: helpers named stills branches that way, and the
cleanup only knew `stills/*`. `branch-cleanup.yml` now treats both names alike (7 days after the last merged PR naming it, 30 days if
none names it, never while an open PR names it). Briefs keep saying `stills/<topic>` (the rule now also in rules-common.md).
