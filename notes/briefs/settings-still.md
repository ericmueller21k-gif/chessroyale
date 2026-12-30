# Settings never moves as it loads

Read first: `notes/briefs/rules-common.md`, `docs/rules/eric.md` ("Nothing hidden, nothing shifts"), `docs/areas/README.md` (Settings' area page).

**What happens.** `FriendSettings` (packages/app/src/components/Friends.tsx) returns null until the friends list has loaded, then its whole
section (Do not disturb, Invites from, Show when I'm online) pops in ABOVE Handbook and "Show the walkthrough again", and everything under it
jumps down. A press just then is lost: the button gets the press, the page moves, the release lands elsewhere, and nothing happens. It cost
`e2e/walkthrough.spec.ts:274` a retry on GitHub (Dec 30, desktop, #1941's run, shard 15: the button had the focus and Settings was still open 5 s on).

**Do.**
1. The section is there from the first draw, its controls greyed until the answer comes (as `FlagChoice` in screens/Settings.tsx does), at the
   exact height it has once loaded. No answer (offline, failed): it stays greyed, same height. Signed out keeps today's sign-in line; a page
   that doesn't yet know whether you're signed in must not swap one for the other in a way that moves what's below (reserve the taller one's room).
2. Look for every other thing on Settings that appears or grows after the first draw, and give it the same treatment: the account section,
   install, sounds, country, "your account didn't load". Measure it: record the top of every section's heading from the first draw until
   five seconds on, with each `/api/` answer held back one second, signed in and as a guest, phone 390x844 and laptop 1366x768. None may move.
3. A check in the existing settings or friends spec that does that measurement (fails on main, passes with the fix). Leave
   `walkthrough.spec.ts:274` as it is.
4. No new words if you can help it. If one is needed: all six languages.

**Lane:** targeted. Every key size looked at, light and dark, loading and loaded. PR body in `notes/pr-body-settings-still.md` (under 40 lines), a
decision note of about five lines. `claude/inventory` and `claude/signout-seat` also touch Settings words and sign-out: keep your diff off those lines.
Report the sha to the director; don't open the PR.
