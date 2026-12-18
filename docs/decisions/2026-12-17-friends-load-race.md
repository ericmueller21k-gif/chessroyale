# A friends list load can't undo a newer action (Dec 17, 2026)

**What happened.** `e2e/friends.spec.ts:88` flaked on #1451's run: Bo tapped "No one" under Invites from, and the radio went back to
"Everyone". A list load (`loadFriends`) already out when the setting was saved came back after the save's answer, older than it, and
replaced it. A player tapping a setting right after opening Settings could see it flip back.

**The fix.** `friends.ts` counts actions sent (`acted`); a load that was out while an action was sent is dropped and asked for again.
A unit test in `friends.test.ts` holds a load open across a save: it fails on the old code and passes now.
