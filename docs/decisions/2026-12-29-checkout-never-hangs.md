# CI: a hung checkout is dropped after a minute (Dec 29, 2026)

Twice in two days a CI machine got stuck downloading the code: on Dec 29 `git fetch` said nothing for 53 minutes and held up a PR whose
other 13 parts were done in six. Git waits forever on a silent connection unless told otherwise.

- **`GIT_HTTP_LOW_SPEED_LIMIT` and `GIT_HTTP_LOW_SPEED_TIME`** (under 1,000 bytes a second for 60 seconds) are set for `check` and `e2e`.
  Git then fails, and `actions/checkout` retries the fetch by itself.
- Not a time limit on the step: that would fail the job and need a person to run it again.
