# Delta review: #1169's fix round. Opus, xhigh, read-only. About 40 min

Full lane (fair play, stored identities). PR #1169, branch `claude/anticheat-evasion` (head 458325a2: the fixes plus main merged). The
first review and its probes: `git fetch origin review/anticheat-evasion:refs/remotes/origin/review/anticheat-evasion && git show
origin/review/anticheat-evasion:review.md` (probes in `probes/`). The fix round: `git diff acb10a62..458325a2` minus main's merge (the PR
body's "Review fixes" section says what each finding became). Check each Must is closed (re-run the original probes P1-P4 against the new
code: each should now fail the way the review wanted), the new link rules (live only while the target is pooled, once per pooling,
device recency 30 days and a 3-account cap, identity links only for accounts made after the pooling) can't be dodged trivially and don't
link honest families more, the SQL's cost per PLAY, privacy (identities kept only while pooled), and that nothing new broke. Write
`review.md` on orphan branch `review/anticheat-evasion-delta`: verdict, Must / Should / Nits with file:line and a failing case.
Three-line report. Commits end only with `Claude-Session: <your session URL>`.
