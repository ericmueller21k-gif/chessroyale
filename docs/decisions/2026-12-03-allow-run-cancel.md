# The director may cancel workflow runs (Dec 3, 2026)

Eric, Dec 3, after the runner queue held every PR for hours and the permission check blocked cancelling queued runs: "yes, I do want
that rule so you can do it."
`.claude/settings.json` allows one command, `gh api -X POST repos/ericmueller21k-gif/chessroyale/actions/runs/<id>/cancel`, so a session
can cancel a queued or stale run (a superseded test run, a sim batch that has to wait) to let a PR's checks through. Nothing else is allowed by it.
It takes effect in sessions started after it is on main.
