# Delta re-review: PR #1438, friend trades server, the review's fixes (Opus, xhigh, alone; full lane; read-only)

Branch `claude/friend-trades`: the first review ran on 370d94bd; the fixes are commit 60c0743a. Review ONLY `git diff 370d94bd 60c0743a`
and what it touches, about 30-45 minutes. The first review's findings and the fixes made:
- M1 admins could mint tradeable copies (grant + open crate) -> once TRADES.enabled is on, a trade between an admin and a non-admin is refused.
- L1 an expired-but-unpruned trade revived via the other-trades version bump -> `AND updated_at > now - openHours`; cleanup keyed on the nonce.
- L2 unfriend/block left the trade open and `theirs` visible -> removeFriend batches cancelPairStatement; theirs only while open and friends.
- L3 open-trade cap counted the opener only -> both sides counted.
- L4 admin copies looked tradeable -> tradeHolds marks them null.
- L5 heavy polling -> GET /api/trades/ID/pulse (one row read).
- N1 prune index; N2 adoptGoogleEmail sets way_in_at; N3 fair-play review/pool can't trade (and the move guard); N4 closed/banned get 403.
Check each fix is right and complete, and that none opens a new hole: above all item safety (dupes, lost items, double moves, a batch
statement running after its guard failed), the friendship batch (can removeFriend's batch fail half-way or cancel the wrong pair's trade?),
the pulse route's access (a third party reading another pair's trade?), and the new guard conditions in the move batch.
Run what you need (`npx vitest run <files>`; typecheck). Probes in your scratchpad; push nothing.
Report with send_message to "@parent": "can merge" or findings ranked High/Medium/Low/Nits with file:line, failure and smallest fix.
Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools beyond that report, or read
auth/config files. Never touch the real database or the Cloudflare account. American English.
