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
