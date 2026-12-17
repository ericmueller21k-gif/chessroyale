# The director's hand-off files leave main (Dec 11, 2026)

Dec 6-7, 22 hand-off files reached main under `notes/` (PR bodies, two briefs and 11 stills, 1.4 MB), though rules-common says `notes/`
never goes on a work branch: the PR prep script stripped `review/` and root markers but not `notes/` (the Dec 10 bloat sweep, Q1). The
script now strips it too, and this removes the folder from main. Every file is kept on branch `claude/director-notes`, at the same path.
