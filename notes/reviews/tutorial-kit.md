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
