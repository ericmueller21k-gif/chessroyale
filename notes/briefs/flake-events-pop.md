# Flake fix: events.spec.ts:177, the Weekly Cup pop-up (main red, Dec 5)

Model Opus, effort medium (one flake, find its cause, fix and a test). Branch `claude/flake-events-pop` from main. Read CLAUDE.md
("Fix the cause, not add a checker"; never skip, retry-wrap or loosen a check to get green).

Main's full run on 9ac75290 (after #1253, Chandy; unrelated) went red: `e2e/events.spec.ts:177` (phone) "the pop-up opens by itself
on a signed-in account's first home visit of the week, only if it can enter (Dec 3), and Enter opens the event's page" passed only
on its retry. Error at events.spec.ts:207: `expect(locator('.ev-pop')).toBeVisible()` (15 s) failed. Run 47474818950, shard 5
of 15; its trace is in that shard's `e2e-report` artifact (`gh api repos/ericmueller21k-gif/chessroyale/actions/runs/47474818950/artifacts`).

Where I'd look first (unverified): Home.tsx ~987-998 opens the pop-up when `popDue(events)` (events.ts) and `popupFree("cup")`
(first-games.ts: one pop-up a home visit, after a first finished game). Its effect's deps are `[due, tourUp, queueing, !!notice,
finished]`. If something else holds the visit's pop-up (the Welcome Crate notice, quests, the day streak) or `notice` is set, or
the events list or the profile lands in an order the deps miss, the pop-up never opens on that visit. That could be an app bug a
real player hits too, so fix it in the app if so. Read the trace before guessing.

Done: the cause named in the PR body, a fix at the cause, the spec run 20+ times locally (`--repeat-each`) under the e2e lock with
0 fails, a 5-line decision note if a call was made. PR body in `notes/pr-body-flake-events-pop.md` on claude/director-notes. Push and
report; don't open the PR.
