# The tutorials' kit, part 2: new accounts start by themselves, and the light stays on the screen

What was left on the kit before the tutorials can go live. `TUTORIAL.live` is still false, so players see none of the tutorials' changes. They do get one fix, below.

**A fix for players:** when a Battle Tower party's START never got you up to the floor (the server couldn't be reached, or you went out during the walk), your own Start after it went to the old party's floor. Now it goes to yours.

**What changes for admins and test servers**
- **A new account is taken in once.** 50 v 50 opens as home's walkthrough closes, and the tower's tutorial opens on the first walk into the tower. `TUTORIAL.newFrom` (off for now) says which accounts count as new.
- **It waits while you're busy:** a match, a search or lobby, a party or its sheet, an invite or joining one, a card or pop-up of home's or the tower clerk's, Auto chess, the walk up to a tower floor, or a question about that floor. Nothing is marked taken, home's pop-ups don't wait for it, and it opens as that ends.
- **The music plays at half its level** under a tutorial, so the narrator is heard over it.
- **The light and the glow stay on the screen.** When a phone is turned, what a part scrolled to comes back. A lit board is lit to its squares: the row it's in showed as a bright line or strip beside it on phones, tablets and at 900 x 700.
- **A tutorial that can't open says why:** the list stays, and the row reads "Finish your match first."
- **A match that closes a tutorial** no longer leaves an extra step for Back.
- **Home's link to the tutorials** stays until the Welcome Chest is opened, not only until it's ready.
- **`data-tut-room="4 6"`** on a thing sets the room round it, so parts can drop their own workarounds.

**Server:** the profile answer has `tutorialsWaiting`, the parts a new account hasn't started. No database change.

**Order:** after #1697, #1693 (it brings Lights Out's meter into a computer's window; the box rule fails on the boss's `two` without it) and the Welcome Chest.

**Changed checks.** None removed, and no guard of `docs/rules/eric.md` touched.
- `tutorial-box.ts`: fails when the narrator covers what's lit → also when a lit thing or the glow's line is off the screen, or a lit board's light reaches past its squares.
- `tutorial-kit.spec.ts`: the light is as big as the board's element → as its squares.
- Time limits, for machines that draw 2 or 3 frames a second: the kit's walk 60 → 270 s and its server-tick test 180 → 300 s; Squads' walk 120 → 270 s and its test 150 → 300 s. Both walk with the shared `e2e/tutorial-walk.ts`, their expected steps unchanged.
- `music-dip.test.ts`: a second dip, "one undip brings it back" → it comes back as the last of the two ends (Gravity Well's in a tutorial).
- `golden/me-answers.txt`: four answers gain `tutorialsWaiting: [crowd, tower]`.
- e2e browsers start with the tutorials already taken, so other specs aren't interrupted; a spec can opt out (`tutorialsTaken`).

Added: the room attribute, a match's history step, a new account from home and in the tower, and one that's in a search, at a party's link, at a lobby's link, or joining a friend's tower party or lobby with the server slow to answer (`tutorial-kit.spec.ts`; each fails with its wait taken out); an invite that runs out unseen goes by itself (`friends.test.ts`); the walk up to a tower floor by both STARTs, a floor's question in the lobby, and your own Start after a party's floor you never got up to, both ways (`tower-party.spec.ts`); one held while another tutorial is open; unit tests for who is new, what's waiting, the music, and `/api/me` calling nobody new off the test servers (`arrival.test.ts`).

**Checked:** typecheck; app and e2e unit tests, 4,615 passed, 4 skipped. The tutorial, tower-party and battle-tower specs on the phone, all passed. Core and two server files passed the round before; friends, front-door and events two rounds before. The box rule passes on all five real parts merged in a scratch copy with #1693. Looked at every key size and 1536 x 730, in dark with reduced motion.

**Not in it yet:** the server saying the chest was opened, which waits for the chest to be in main.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz
