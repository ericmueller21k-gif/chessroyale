# HunChess in Firefox and Safari: find what doesn't work there, fix the causes

While the screen fitting was tested in other browsers, three faults showed up **on today's page too**:
1. Firefox: a solo battle isn't kept, so a reload offers no "Resume".
2. Firefox: after a reload, the browser's Back stays on the Handbook instead of going back.
3. Firefox: in Chess Town a ground square is sometimes missing (dark blue) at 2560x1300.
The game is tested in Chromium only, so there may be more.

Branch `claude/other-browsers` from origin/main. Read `notes/briefs/rules-common.md` first.
- **First reproduce and find each cause** (some may be the test's browser, not real Firefox: say which, with a source).
- Then walk the game's main paths in Firefox and in Safari's engine (WebKit), phone size for WebKit and 1366x768 for both: home, sign-up form, a solo boss battle with a drag and with taps, a power's
  animation, the end page, the 1 v 1 search against a second browser, the town, a building, the shop, a crate opening, the locker, sounds starting on the first tap,
  settings, all six languages' letters. Look at pictures beside Chromium's.
- The browsers: this container has Chromium only. The screen fitting's author ran the two others through a temporary GitHub workflow on its own branch (Playwright's image has them): see
  `git log origin/claude/fit-screens` for that commit, do the same on your branch, and take the workflow out in your last commit. One run at a time, two jobs at most: our machines are busy.
- Fix what's real and small, each with a test that would have caught it where Chromium can show it. Something big: tell the director first.
- Not yours: anything in `packages/app/src/fit/` (another branch), Classic, bosses' art.
**Lane:** targeted. All of `packages/app/test` and the typecheck before you push. Then `notes/pr-body-other-browsers.md`, the sha and a short list (fixed, not
real, left and why) to the director by message.
