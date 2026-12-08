# Fix #1332 (sideways tablet = laptop layout): the live window must stay off touch screens (Opus, effort medium)

Effort medium: one obvious bug with a clear fix and an existing test.

PR #1332, branch `claude/tablet-across-laptop` (head 2d49fcdc). Its CI failed (run 48019061276, shard 3): `e2e/live-window.spec.ts:24`
(phone project) at line 37: at 1366 x 1024 on a touch screen, `.fd-livewin` now mounts (expected 0). Cause: media.ts now gives every
`(hover: hover) and (pointer: fine)` query with a computer's width a sideways-touch alternative (`ACROSS_TOUCH`), and
`LIVE_WINDOW_MEDIA` (bot-replays.ts) is one of those, so Home's `useMedia(LIVE_WINDOW_MEDIA)` turns on for a sideways tablet.

**The director's call (keep it):** the live window stays a computer's only (a mouse), as Eric's Oct 12 rule says and as the test checks
("Not even a phone or tablet whose screen is a computer's width"). The tablet gets the laptop's layout without the live window: the same
home a 900 to 1279 px laptop shows, no bot match playing, nothing fetched (less lag on a tablet). Don't edit live-window.spec.ts.

Fix it in the simplest way that makes the intent plain: e.g. the live window's check doesn't go through media.ts's rewrite (it reads a
real mouse), or media.ts leaves alone a query marked as needing a real mouse. Pick one, say why in a comment. Check that nothing else on
the sideways tablet's home moves or leaves a hole where the window would be (one still at 1024 x 768 touch, compared with a 1100 px
laptop). Add one line to `docs/decisions/2026-12-08-tablet-across-laptop.md` for this call.

Run: the typecheck, the app unit tests you touch (media.test.ts), `npx playwright test e2e/live-window.spec.ts e2e/home-layout.spec.ts`
(both projects). Run `node scripts/impact.mjs --since` before pushing. Commit on `claude/tablet-across-laptop` (no new branch, no force).
Commits end with only `Claude-Session: <your session URL>`. Push, then send_message to session_01JuCWRuPpvjpkJLcU3sM3cR with a few
lines (what changed, the tests run) and stop. Don't open a PR. American English.
