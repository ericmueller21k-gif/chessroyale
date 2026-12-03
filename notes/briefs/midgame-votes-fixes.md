# #1186's review fixes: the turn that waits for nobody (M1) and the Shoulds. Opus, xhigh (match rules, lobby). About 1 h

Branch `claude/crowd-midgame-votes` (PR #1186; merge origin/main first). The review: `git fetch origin
review/crowd-midgame-votes:refs/remotes/origin/review/crowd-midgame-votes && git show origin/review/crowd-midgame-votes:review.md` (probes in
`probes/`). Do M1 (a connected round human whose own time and extras are both over counts as done; the pick and the disconnect then lock at
once; the probe becomes a test that fails without the fix), and S1-S5 as the review asks (S3: make the back-compat claim true or correct
it; an old app must not show the wrong vote or merge a wrong patch: pick the simplest safe route and say which). Nits: the cheap ones.
Tests that fail without each fix. Update notes/pr-body.md ("Review fixes": what each became; checks changed old → new). Typecheck +
server/core/chess unit tests + the crowd e2e you added. Push; three-line report. Commits end only with `Claude-Session: <your session URL>`.
