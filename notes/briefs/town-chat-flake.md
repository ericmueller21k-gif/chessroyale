# Flake: town-chat.spec.ts:357 at :394 (phone), fix at its cause

Effort medium. Opus. Targeted. Push WIP at each real step.

Seen Dec 12 on PR #1376's run (7e5bf570; not that PR's files; passed on retry): project phone, "the stream takes touches itself and
scrolls back ... to a line 4 minutes old", error at :394 `expect.poll(() => inBox(page, old), "the 4 minute old line is in view",
timeout 5000)`: "Timeout 5000ms exceeded while waiting on the predicate". The test finger-scrolls back (`scrollBack(page, phone, at)`,
then up to 4 more of 1500 px) and waits for the old line to be in the box.

Find out why it sometimes doesn't get there: is it the test (a swipe on a slow CI runner registering short, momentum still running
when the loop checks, the loop's `inBox` read before the scroll settles), or the app (a touch scroll that sometimes doesn't move the
stream: a real bug a player would hit; the box catching a touch as a pan of the map)? Reproduce under load locally (e.g. run it 20 times,
or with other workers busy). Fix the cause: if it's the app, fix the app; if it's the test, make the test wait for the real condition
(scroll settled, the line's offset) instead of a guess. Never just raise a timeout. Run it 20 times after the fix; all pass.

Before you start: `node scripts/impact.mjs <real paths>`; before pushing, `node scripts/impact.mjs --diff`.
Branch: `git fetch origin main && git checkout -B claude/town-chat-flake origin/main`. PR body at most 20 lines to
`notes/pr-body-town-chat-flake.md` on claude/director-notes (cause, fix, the 20 runs). Report to the director,
session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five lines. Read notes/briefs/rules-common.md first. Commit
messages end only with your Claude-Session line. American English.
