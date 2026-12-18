# 50 v 50's votes during the game: the review's fixes (Dec 3, 2026)

The review of #1186 found that the board could wait for nobody on Extra time (M1). It also found that an app from before the votes would show the wrong vote (S3).
The calls:

- **The turn ends once nobody here can still pick.** A player whose own time and extras are both over counts as done, so the last pick
  on Extra time, or that player leaving, locks the turn at once. This applies only with Extra time on. Without it, a player whose bank
  ran out still holds the turn to the latest deadline, as before this PR. That is a separate question for later.
- **The votes during the game are their own message, `midVote`** (the same fields as `vote`). An app from before them ignores it and
  stays on the cut's screen until the next move, so it never shows its first pre-game vote or takes that vote's settings. This was the
  simplest safe route: no version check, and the new app reads both messages through one handler. An old app still misses a restart's
  stage count and Extra time, as it would any new rule, until it reloads.
- **A vote is skipped when nobody still in is here,** as when nobody still in is a person. Nothing changes, as if the left option had won.
