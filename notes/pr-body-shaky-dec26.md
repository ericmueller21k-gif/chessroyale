Four checks passed only on their second try on Dec 26. Two of them had found real faults in the game.

**What players see**
- In a 50 v 50 party's friends sheet, Invite is greyed until the party has answered. Tapped before that, it made a private lobby, took you out of the party and invited your friend there.
- While your party searches, Invite makes no lobby either. (No test of its own.)
- In the tutorials, on a turned tablet or a resized window, the narrator moves off a button or clock drawn a moment late.

**Causes of the other two (the tests' own)**
- `silly-fit.ts` set the window's size and then a pixel ratio of 1 in a second step. A board measured in between came out 304 px wide, as on no phone, and one line had no room.
- The sidekick's wave is short, and a slow machine's first look came after it.

**Checks changed (old → new)**
- `friends.spec.ts`, 16-letter names: tapped Invite at once → the party's answer is held; Invite must be greyed in place, then enabled with nothing moved; Bo's toast must say "to their 50 v 50 party".
- `tutorial-box.spec.ts`: new check, a turned tablet whose arrows are drawn late. `tutorial-box.ts`: two helpers exported, one added (`toLine`).
- `silly-fit.ts` `eachSize`: pixel ratio 1, set after the size → the device's own ratio. No check in it changed.
- `silly-fit.spec.ts`, the longest tip with Chat open, at 320 x 568 only: at most 40 px over the newest message → 40.5, the half pixel every other size has. (The feed scrolls by whole pixels; the most any two-row message gave is 40.16.)
- `town.spec.ts`, the sidekick's wave: looked from outside for up to 2 s → recorded in the page from before the tap; must be exactly idle, wave, idle, and still so 0.5 s later.
- `town.spec.ts` is named in `docs/rules/eric.md` for two other checks, which are unchanged. Nothing removed or skipped.

**Tests:** each of the four failed on the old code under a forced delay, then passed 5 of 5 under the same delay. Typecheck and the app's unit tests pass (5,057). Invite greyed was looked at in all 8 key sizes: in place, nothing shifts.

**Lane:** targeted. Decision: `docs/decisions/2026-12-26-invite-waits-for-the-party.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
