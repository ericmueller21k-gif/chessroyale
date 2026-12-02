# Squads: hide the Mercenary from the in-game vote for players (Opus, medium; targeted lane)

Queued since Dec 1 ("Follow-up: hide Mercenary from Squads' vote for players (small)"). Find where Squads' in-game vote offers the
Mercenary (`packages/chess/src/squads/`, the server's `squads-*.ts`, the app's Squads screens; `git log --all --oneline | grep -i
mercenar` for its history, and `docs/areas/squads.md`). Players should never see the Mercenary as a choice in that vote; keep it for
admins and tests if the code already separates them, and keep every rule that decides who can pick it on the server (not only hidden
in the app). If "hide" would leave a gap or a shift on screen, follow eric.md (nothing shifts): the vote's other choices keep their size
and place. Prove it with one focused check in the existing Squads spec and a unit test on the server rule. Branch
`claude/squads-mercenary-hide` from origin/main. Typecheck. One still per platform of the vote. PR body to `notes/pr-body.md`. Don't open
PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 3 lines.
