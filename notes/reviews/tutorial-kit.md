# Review: the tutorials' kit, round 3 (Dec 23, 04:46Z)

Read `claude/tutorial-kit`, 0c334ac42..651b2f590bea10a431885a0dcd0f1047dc62eb61, less main. Filed by the director from the reviewer's message (session_01JuCWRrtLr9EzWvpeD8e8ui).

**Verdict: MERGE once its full run is green.** Nothing blocks.

- A player who isn't an admin sees and reaches nothing while `TUTORIAL.live` is false: the home link, Settings' section and `/?tutorial=` all go through `hasTutorials()` or `testParams()`. The server answers a signed-in player 404 and a guest 403.
- In the app a part can't be ticked without reaching its end. The API called by hand can finish a part 20 s after its start (`TUTORIAL.minPlaySec`): the design as written; decide before launch whether 20 s is enough, as the chest hangs on it.
- A real match closes an open tutorial at once, with the device's own time and the match's address back. Later joins must set a fresh history state before `connect()`.
- The merge's account.ts and Legal.tsx are right. A, B and C each have a test that fails without them.

**Follow-ups, before `live`** (sent to the kit's helper for claude/tutorial-kit-2; 1 goes in the kit's PR)
1. No test notices if everyone gets the tutorials.
2. The chest can say "You've opened it." and home's link vanish when the fifth finish lands but the profile's re-read fails.
3. Home's link also hides when the five finishes are only on the device.
4. A tutorial refused because a match is open says nothing.
5. es, de and pt-BR have none of the 20 `tutorials.*` lines.
6. A tutorial closed by a match leaves an extra history entry.

**Run:** 77 unit tests, typechecks, the build. No Playwright by the reviewer.

## kit-2: claude/tutorial-kit-2 at 5a7e2587122c715536f1f64459b9e41ec2561c42 (read as c032dee49..5a7e25871, Dec 23)

Filed by the director from the reviewer's message. **MERGE AFTER fix 1.** It can't reach a player today (`live` is false, `newFrom` is null).

1. **Fix before merge: the automatic start opens over a search, a party and an invite.** `takeIn()` (progress.ts) is stopped only by a match's
   MatchLink, an open tutorial or `?tutorial=`. The 1 v 1 search (DuelQueue) and every party (PartyClient) have no MatchLink; Home.tsx:956 adds
   only `queueing`; Town.tsx's shopReady adds nothing. Shown in Chromium with a mocked API: `/squads/party/CODE` (over the party sheet),
   `/lobby/CODE` (over "Join lobby CODE"), `/1v1` (over the search, still asking the server), and `takeIn("tower")` during a 1 v 1 search. By
   reading: a friend's Battle Tower invite is likely the commonest case (joinTowerFromInvite, then shopReady). It also spends the one automatic
   start. Suggested: one shared "busy" answer that `tutorialWaits()` reads. Tests for a search, a party and an invite.
2. If takeIn is refused because a match is on, `taking` stays true and home's pop-ups stay held, a moderator's warning included. (By reading.)
3. Test gaps: takeIn no longer asking hasTutorials(), and api.ts sending 0 instead of null with test switches off, both pass today's tests.
4. "New" goes by `users.created_at`: a guest from before go-live who signs up later isn't taken in. **Director: on purpose.**
5. Before live: `tutorials.inMatch` is missing in es, de and pt-BR too.

Right as built: only a new account, never a guest (server, tested); only while live; once each; a non-admin sees nothing today (checked on a
built app with test switches off); Back and history (an extra step can remain if a match arrives while the part has its own pop-up open, minor);
last round's follow-ups 2, 3, 4 and 6. The light, `data-tut-room` and scroll: read, nothing wrong found; not tried on a turned phone.
Ran: 88 tests in 6 files, app and server typechecks, the build. No Playwright specs run.

# kit-2, the fixes (Dec 23), filed by the director from the reviewer's message

Read at 780ec067c (0e5a9e90, b2fbbba2, 780ec067). **MERGE AFTER fixes 1 and 2.** Neither can reach a player today (`live` false, `newFrom` null).

1. **A busy state that never clears:** an invite that expires before its pop-up could show. `FriendToast` draws nothing for it, so its timer never starts, but `inviteToast()` (friends.ts:104) still returns it.
   Seen in Chromium: a 1 v 1 search, an invite that expires during it, then Cancel: no tutorial 24 s later. Fix tried: return the invite only while `toast.inv.expiresAt > Date.now()`.
2. **A busy state that's missed:** from Accept on a friend's invite until the server answers (App.tsx's join calls `taken()` first). Seen with a 2.5 s answer: a tower party's join had 50 v 50's tutorial over
   the town; a lobby's join opened it and the match closed it, its one automatic start spent. A Squads party is right. Fix: "joining" is busy until the join is done, then `busyChanged()`.

**Smaller:** 3. an invite already waiting as the page loads: the tutorial opened over it (`friendsLoad() === "waiting"` as busy). 4. Home's list of open things leaves out `quests.open` and `eventsOpen`; the tower's
lobby, the clerk's card. 5. Gravity Well's `undipMusic()` ends a tutorial's dip.

**Right:** 1 v 1's search, party and lobby links (Chromium); 50 v 50 and Squads lines, a raid's lobby, a stepped-out lobby, 50 v 50's party (by reading). A tower party being formed: a short gap, unlikely for a new account.
The music comes back however a tutorial goes, and the player's own volume isn't touched. Last round's points are closed; es, de and pt-BR still to come before live.
**Director's addition:** Auto Chess for two (#1699) wasn't in this branch: its search and its running game must count as busy when it lands.
**Run:** 96 tests in 7 files, app and server typechecks; no Playwright specs.

# kit-2, the second fixes (Dec 23), filed by the director from the reviewer's message

Read as 8b5717566..5ad55e822. **MERGE AFTER fixes 1 and 2.** Last round's two hold (rerun in Chromium). These were there before this commit; no player can reach either today.

1. **A tower party's START opens the tower's tutorial over the walk up.** PartyClient closes itself first (squads.ts, onMessage "party"), and `onPartyFloor` closes the clerk's card, so nothing is busy until the
   match is joined: open 0.4 s after START, still at 3 s. Fix: hold from `onPartyFloor` until the match is on or the walk is called off; the same for the clerk's own START.
2. **A part started from the list can open by itself again:** only `takeIn()` marks a part taken. Seen: 50 v 50 opened from the list in a hold, skipped, opened again as the hold ended. Fix: mark it in `tutorialStarted()`.
3. Smaller: a hold that ends while another tutorial is open loses the start for that visit, and home's pop-ups stay held. Fix: "no tutorial open" as part of `go` in `useTakeIn`.

**Right:** every hold ends (joins give up after 5 s, letting go twice counts once), the 3 s wait for the friends list, the music's count.
**Changed check:** music-dip.test.ts, "one undip brings it back" → "it comes back as the last of them ends".
**Run:** 68 tests in 5 files, app typecheck; four breaks on purpose each caught; no Playwright specs. Next: one last delta with Auto Chess's search and the last merge.

# kit-2, the third fixes (Dec 23), filed by the director from the reviewer's message

Read as 1fe7d17e2..783c5f4f9. **MERGE once its PR run is green.** Last round's three hold (rerun in Chromium). Two small new ones, for the last merge:
1. `lobbyUp` too soon: a floor whose start answers with a question ("Bosses resting", …) shows the lobby, and the tutorial opens over the question. Fix: `useHoldTutorials(!!towerAsk)` in Town.tsx.
2. `lobbyUp` stays cleared: Back tapped twice in the floor room leaves passNext = "front". Fix: in shopReady, skip only when passNext is another room than this one.
**On main already (by reading):** `partyNext` is cleared only when towerUp gets an answer; with the server unreachable at a party's START, or Go out during that walk, your own Start goes to the old party's floor.
Fix: clear it in towerUp's failed answer and in goOut. (The director: goes in with kit-2.)
**Right:** a list start marked taken, "no tutorial open" in `go`, the open list's hold, Auto Chess's whole screen as busy (its search lives there).
**For the last merge with #1699:** App.tsx, the invite host's `join`: every join needs joining(...) before taken(); reads.ts: keep both columns.
**Run:** 69 tests in 5 files, app typecheck; no Playwright specs.

## The last merge, 1bc0f68d4 (PR #1720), Dec 23 15:22Z: MERGE once CI is green

Before `TUTORIAL.live` turns on (both go into claude/tutorial-kit-3; no player reaches either while it's false):
1. Taken in twice: the tower's tutorial opens again on a second device after it was started and skipped on the first (doorAsks() doesn't know the server has the start). Shown by a unit test and in Chromium.
   Fix: /api/me says whether the tower's was started; doorAsks() answers false if it was.
2. In the tower's lobby it opens over the seal's shop page (a delayed start) and over "Leave Chess Town?" on a computer (as an invite's toast runs out). Fix: hold in ShopRoom while a card is open, and in OnTop.

Tried and held: an Auto Chess invite accepted at home; a door with no answer; a non-admin with live off, even with a wrong /api/me; the chest's words after opening on another device; Back.
Not testable here: Chrome's own Back button may skip a step added at load before any tap: one try on a real Android phone before going live.
Still due before live: es, de and pt-BR have none of the 22 `tutorials.*` lines.
Ran: 142 tests in 15 files, typechecks, the app's build; five deliberate changes each failed a test. No Playwright specs, no layout.

## claude/tutorial-kit-3, delta (334c73df1, #1724; Dec 23, 17:59Z): MERGE once green

Both of last round's findings are fixed. Two new ones, neither reachable while `TUTORIAL.live` is false:

1. **Before it goes live: the tower's tutorial opens for an older account that has already started climbing.** `shopReady` asks `tutorialWaits("tower")` before `towerDoor()` has run, and `towerDoor()` is what clears the door's last answer (`firstAtDoor`). Shown in
   Chromium with ?towerdoor: the clerk's card is open as the door answers "never climbed", so it's held; Start, up to floor 1, Back to the lobby, and it opened with a run under way. Fix: in `shopReady`'s lobby branch call `towerDoor()` first, keep its answer,
   and have `roomShown` use it instead of calling again (tried in the reviewer's copy: 6 lines added, 4 removed).
2. **Smaller: Back tapped while the lobby is still black** (up to 3 s if the friends list doesn't answer). The tap is kept (`outNext`), the tutorial opens anyway, and as it ends you're walked out. Fix: hold the tutorials from the moment `outNext` is set until
   you're out; `tookIn` then ends at once, the room shows, and you leave as you asked.

Ran: 130 tests in 13 files; two deliberate faults each failed a test. The layout watch's four were read, not rerun.

## claude/tower-door-order, delta (d0b9c7817; Dec 23, 18:54Z): MERGE once green

Both of kit-3's findings are fixed, rerun in Chromium with a mocked API. The ways out while the door's answer is still coming (Back early, during the fade, the browser's Back and Leave, the friends list never answering): nothing opens outside, nothing is
spent, and the next visit opens it. By reading: up to a floor before the answer; out through the door on foot; neither flag can spoil a later visit. Ran: 98 tests in 10 app files. Check on CI that both new e2e tests passed without a retry.

Small, there before, not acted on: Back tapped while the elevator asks the server for your floor is lost if the server refuses (`throughDoor` doesn't look at `outNext`); you stay in the lobby under the note.
