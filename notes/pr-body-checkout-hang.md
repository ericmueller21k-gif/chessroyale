Twice in two days a CI machine got stuck downloading the code. On #1887, `git fetch` said nothing for 53 minutes and held up a run whose
other 13 parts were done in six. Git waits forever on a silent connection unless told otherwise.

**What changes:** `check` and `e2e` set `GIT_HTTP_LOW_SPEED_LIMIT` and `GIT_HTTP_LOW_SPEED_TIME`: under 1,000 bytes a second for 60
seconds, git gives up and `actions/checkout` retries the fetch by itself. Nothing players see changes.

**Checked:** against a local server that accepts a connection and never answers, git with the setting (at 10 seconds) stops with "Operation
too slow"; without it, it was still waiting when stopped after 30. This PR's own runs use the new setting. A real hang on GitHub's machines
can't be caused on purpose, so the retry there is unproven until the next one. No test changed.

Reasons: `docs/decisions/2026-12-29-checkout-never-hangs.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
