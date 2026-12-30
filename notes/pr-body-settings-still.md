# Settings never moves as it loads

The friends section came in with the friends list, above How to play, and pushed the page down under a press, which was lost
(`walkthrough.spec.ts:274`, retried on #1941). Measured on main, each answer held a second: How to play moved 248 px on a laptop
and 290 px on a phone; the account and tutorials sections moved too. Now no heading moves.

**What players see**
- **FRIENDS** is there from the first draw at its full height, greyed until the list comes. If the list never comes, it stays greyed.
- A guest sees those greyed controls with today's sign-in line under them (it was the line alone). Everyone's page keeps that line's
  room, so signed in there's a little more space above How to play (25 px on a computer, 42 px on a phone).
- **ACCOUNT** says "Loading…" (words we had) as the page's last section until the account is here; the email and tutorials sections
  come in under it, all at once. If the account doesn't load, "Try again" shows there as before.
- **THE APP**: its line keeps the longer text's room, as Chrome's offer to install comes late.
- A friends setting that isn't saved says why in the floating note at the foot of the screen, not in a red line that pushed the page.

No new words. `claude/inventory` and `claude/signout-seat` don't touch these lines.

**The call to check:** the brief asked for the account section greyed in place too. A guest's is about 400 px taller than a signed-in
player's, so keeping the taller one's room would leave a big hole. It's last on the page while it loads instead, so nothing moves.

**Checks**
- New: `e2e/friends.spec.ts`, "Settings never moves as it loads": every heading's place from the first draw for 5 s, phone 390 x 844
  and laptop 1366 x 768; signed in, a guest, no friends list, no account. Fails on main, passes here.
- Changed or removed: none.
- Local: app, server and core unit tests, the typecheck, and 23 e2e tests that open Settings (the languages guard included).

**Lane:** targeted. styles.css makes the PR run 29 specs plus the smoke set. Stills: branch `stills/settings-still`, 7789b1ea6
(every key size, light and dark; loading, signed in, a guest).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrWaeXy2qJsfu3CKyf
