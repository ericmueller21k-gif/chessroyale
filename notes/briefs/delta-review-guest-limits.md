# Delta review: #1130 (guest limits) after its review fixes. Read-only. Opus, xhigh. About 45 minutes

The review (`git fetch origin review/guest-limits && git show FETCH_HEAD:review.md`) found items 1-8 at `b8b5e2ff`. The fixes are
`git diff 82bcf7c0..3595980b` on `claude/guest-limits` (82bcf7c0 is a merge of main; PR body:
`gh api repos/ericmueller21k-gif/chessroyale/pulls/1130 --jq .body`; decision `docs/decisions/2026-12-02-guest-limits-review.md`).
Check: each finding really fixed with a test that fails without it (revert-probe 1, 2 and 6); stored data safe (the new columns and
`guest_crowd`, deleting an account, NULL as no); the US-only default reads the right country signal and can't be set by the client;
a guest can't get around a lock by calling the API directly; new regressions from this round only. Don't reopen settled calls.
≤ half a page `review.md` on orphan branch `review/guest-limits-delta`. Commits end with only `Claude-Session: <your session URL>`.
American English.
