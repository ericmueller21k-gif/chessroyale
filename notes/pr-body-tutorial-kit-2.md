# The tutorials' kit, part 2: new accounts start by themselves, and the light stays on the screen

What was left on the kit before the tutorials can go live. `TUTORIAL.live` is still false, so players see none of the tutorials' changes. They do get one fix, below.

**A fix for players:** when a Battle Tower party's START never got you up to the floor (the server couldn't be reached, or you went out during the walk), your own Start after it went to the old party's floor. Now it goes to yours.

**What changes for admins and test servers**
- **A new account is taken in once.** 50 v 50 opens as home's walkthrough closes, and the tower's tutorial opens on the first walk into the tower. `TUTORIAL.newFrom` (off for now) says which accounts count as new. Once the tutorials are live, the tower's also opens for an older account that has never climbed, as its own PR had it. It now waits as the rest do, and no longer opens over something you're in the middle of.
- **It waits while you're busy:** a match, a search or lobby, a party or its sheet, an invite or joining one, a card or pop-up of home's or the tower clerk's, Auto chess, the walk up to a tower floor, or a question about that floor. Nothing is marked taken, home's pop-ups don't wait for it, and it opens as that ends.
- **The music plays at half its level** under a tutorial, so the narrator is heard over it.
- **The light and the glow stay on the screen.** When a phone is turned, what a part scrolled to comes back. A lit board is lit to its squares: the row it's in showed as a bright line or strip beside it on phones, tablets and at 900 x 700.
- **A tutorial that can't open says why:** the list stays, and the row reads "Finish your match first."
- **A match that closes a tutorial** no longer leaves an extra step for Back.
- **Home's link to the tutorials** stays until the Welcome Chest is opened, by the server's word, not only until it's ready.
- **`data-tut-room="4 6"`** on a thing sets the room round it. Squads, the tower, the 1 v 1 and the champion use it in place of their own ways round the light (`squads.css` is gone).

**Server:** the profile answer has `tutorialsWaiting`, the parts a new account hasn't started, and the locker's `chest` says "opened" once it has been, in the same one read. No database change.

**In it already:** main with all five parts, the Welcome Chest, the Auto Chess invite (#1716) and online Santa (#1714). Accepting an Auto Chess invite holds the tutorials as every other join does.

**Changed checks.** None removed, and no guard of `docs/rules/eric.md` touched.
- `tutorial-box.ts`: fails when the narrator covers what's lit → also when a lit thing or the glow's line is off the screen, or a lit board's light reaches past its squares.
- `tutorial-kit.spec.ts`: the light is as big as the board's element → as its squares.
- `tutorial-box.ts`: measured right after a new size → waits until the screen has settled (2 s at most). It had passed on the last size's light, and missed the 1 v 1's board lit past its squares. Its time limit 240 → 480 s.
- `welcome-chest.test.ts` (server): `chest` after opening, undefined → "opened"; `chestReady` true or false → `chestState` "ready", "opened" or null.
- `welcome-chest-waits.test.ts`: opened when all five are finished and none waits → when the server says so.
- `tutorial-tower.spec.ts`, the door: settled in the tower's own key on the device → in the kit's. It now signs in as an account from before the tutorials (on a test server every account is new), and has 120 s. It still opens once, never for one that has climbed.
- All parts walk with the shared `e2e/tutorial-walk.ts` (the town keeps its own loop), their expected steps unchanged. Time limits, for machines that draw 2 or 3 frames a second, are now 270 s a walk and 300 s a test. They were, walk and test: the kit 60 s; Squads and the 1 v 1 120 and 150; 50 v 50 200; the town 130 and 150; the boss 240 and 300; the tower the same as now. The kit's server-tick test 180 → 300 s.
- `music-dip.test.ts`: a second dip, "one undip brings it back" → it comes back as the last of the two ends (Gravity Well's in a tutorial).
- `golden/me-answers.txt`: four answers gain `tutorialsWaiting: [crowd, tower]`.
- e2e browsers start with the tutorials already taken, so other specs aren't interrupted; a spec can opt out (`tutorialsTaken`).

Added: the room attribute, a match's history step, a new account from home and in the tower, and one that's in a search, at a party's link, at a lobby's link, or joining a friend's tower party or lobby with the server slow to answer (`tutorial-kit.spec.ts`; each fails with its wait taken out); an invite that runs out unseen goes by itself (`friends.test.ts`); the walk up to a tower floor by both STARTs, a floor's question in the lobby, and your own Start after a party's floor you never got up to, both ways (`tower-party.spec.ts`); one held while another tutorial is open; the tower's door for an older account, one that has climbed and one that's busy (`tutorial-progress.test.ts`); unit tests for who is new, what's waiting, the music, and `/api/me` calling nobody new off the test servers (`arrival.test.ts`).

**Checked** on the final merge: typecheck; app, core, server and e2e unit tests, 8,590 passed, 4 skipped. The box rule on all five parts, each part's spec, the kit's, the chest's, tower-party, Auto Chess online and friends, on phone and computer where a test runs on both; battle-tower on the phone, and its small-window test on a computer. The swapped lights looked at in every key size and 1536 x 730.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz
