# The tutorials' kit, part 2: new accounts start by themselves, and the light stays on the screen

What was left on the kit before the tutorials can go live. `TUTORIAL.live` is still false, so players see none of this.

**What changes for admins and test servers**
- **A new account is taken in once.** 50 v 50 opens as home's walkthrough closes, and the tower's tutorial opens on the first walk into the tower. `TUTORIAL.newFrom` (off for now) says which accounts count as new.
- **The light and the glow stay on the screen.** When a phone is turned, what a part scrolled to comes back.
- **A tutorial that can't open says why:** the list stays, and the row reads "Finish your match first."
- **A match that closes a tutorial** no longer leaves an extra step for Back.
- **Home's link to the tutorials** stays until the Welcome Chest is opened, not only until it's ready.
- **`data-tut-room="4 6"`** on a thing sets the room round it, so parts can drop their own workarounds.

**Server:** the profile answer has `tutorialsWaiting`, the parts a new account hasn't started. No database change.

**Order:** after #1697, #1693 (it brings Lights Out's meter into a computer's window; the box rule fails on the boss's `two` without it) and the Welcome Chest.

**Changed checks.** None removed, and no guard of `docs/rules/eric.md` touched.
- `tutorial-box.ts`: fails when the narrator covers what's lit → also when a lit thing or the glow's line is off the screen.
- `golden/me-answers.txt`: four answers gain `tutorialsWaiting: [crowd, tower]`.
- e2e browsers start with the tutorials already taken, so other specs aren't interrupted; a spec can opt out (`tutorialsTaken`).

Added: the room attribute, a match's history step, a new account from home and in the tower (`tutorial-kit.spec.ts`), and unit tests for who is new and what's waiting.

**Checked:** app suite 4,662 passed, 4 skipped. The kit, box and front-door specs, 45 passed. The box rule passes on all five real parts merged in a scratch copy with #1693. Looked at every key size and 1536 x 730, in dark with reduced motion.

**Not in it yet:** the server saying the chest was opened, which waits for the chest to be in main.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz
