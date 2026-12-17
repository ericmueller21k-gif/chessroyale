Title: Friend notices: one toast for invites and friend requests, in one place on every screen

Branch: claude/friend-notices · stills: claude/friend-notices-stills (stills/, before `*.png`, after `after-*.png`) · lane: targeted

**What changed (Eric, Dec 17: "make sure there's consistency there")**
- A friend request gets the invite's toast. Before, a request showed only a count on Friends ("1" / "1 new").
- The toast shows in a phone's Chess Town (phones, tablet, small window). Before, only a computer's town had it.
- On a computer the toast sits in the right column, under FRIENDS › and the live line, at the column's width. Before, it covered
  them, the town's tools in the column and about 30 px of the middle (the town's minimap on a laptop).
- One toast at a time, invites first; a new invite replaces a request's toast at once (invites expire; the request stays on the friends page).
- The friends page shows no toast at any size: its list has each invite and request with its buttons, so they count as seen there.
- Code: `friends.ts` (the toast holds an invite or a request), `components/Friends.tsx` (`InviteToast` → `FriendToast`),
  `FrontMenu.tsx`, `town/TownPage.tsx` (the phone town), `screens/Friends.tsx` (`noticesSeen`), `styles.css` (the computer's place).

**Player-visible**
- New text on the toast: "<Name> wants to be friends", "Friend request", Decline, Accept. Invites unchanged: "<Name> invited you", "to a Crowd lobby".
- Same box, buttons, 20 s (`FRIENDS.toastMs`) and waiting for a front-door page as the invite's. No sound, as before.

**Checks changed (old → new)**
- `packages/app/test/friends.test.ts`, the toast test: `toastOnScreen(inviteToast()!)` → `toastOnScreen(friendToast()!)`; added: the
  request takes the toast after the invite, and a new invite replaces a showing request.
- `e2e/friends.spec.ts`, "the friends page": added one check: Bo's home shows Ann's request in the toast; a phone's under the top bar,
  a computer's inside the right column and under the live line; then no toast on his friends page.
- `e2e/friends.spec.ts`, "50 v 50 Party": the toast's top `< 40` on a computer → under `.rc-online`'s bottom and `< 200` (its new
  place); the phone's `< 90` unchanged. Not a guard test (the notices rule's guard is lobby-close.spec.ts, untouched).

**Tests run locally:** app unit tests (friends.test.ts, 7 passed), app and e2e typecheck, all of `friends.spec.ts` on phone and
desktop: 11 passed.

Decision: docs/decisions/2026-12-17-friend-notices.md · area page: docs/areas/hub.md (Friends).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtk5ZnPGqJL74hiJKm
