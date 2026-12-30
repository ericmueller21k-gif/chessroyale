# Eric's small-changes list (Eric, Dec 2: "keep notes of them for now and don't mention them again ... when I say pull up my notes of
# small changes, then we have them"). Add each one with his words and the date; mark done with the PR. Don't bring these up unprompted.

- [ ] **Ginger's shop stairs (Dec 2):** "in Ginger's shop, like when you run up the stairs, the moment you like cross over on either the
  left or right side for like a single frame, it sort of like tweaks out ... the moment you cross the angle from like going left to right
  to essentially like front to back." (A one-frame glitch at the stairs' turn.) Eric: "I don't want you to do anything" yet.
- [ ] **Battle Tower glitch sweep (idea, Dec 2):** Eric worries about "boss interactions, things being misplaced" (like the zebra's clock
  he had to correct) and "weird glitchiness" on the Tower; he'll test it himself. Idea to offer when asked: an automated frame sweep over
  every Tower floor that flags one-frame jumps (a sprite's position or pose changing more than its motion allows) and overlaps of
  placed objects, using the frames tooling (`npm run frames:boss`, `frames:character`). It can't judge "looks off", but catches jumps
  like the stairs tweak.
- [ ] **Release known-bugs list (Dec 2):** Eric targets release in about 30 days; a short public known-bugs list at release is OK.


- After #1333: multi-page town specs hold idle towns by default (one helper in e2e/helpers.ts, as town-chat and town-ranked do by hand): the cause behind 5 CI slowness failures Dec 7-8.
- **Party of four's figures (Dec 30, measured):** in the tower and the Hidden Boss's room, a party of four's pawn against the boss isn't the ratio you have alone (tower, 1366x768: 0.55 against 0.89; a phone 0.69 against 1.37), and on a computer the God King is 2.26 pawns tall against 1.24 alone. eric.md:106 wants one ratio. A new layout for that corner (pawn 2.5 to 3 times today's on a computer): take it up with the "party that stays together" screens, mockup to Eric first. Table: decision note of `claude/party-hidden-2`.
- **Token box lines are English only** in every language (`tokenGotLine`/`tokenSpendLine`, core boss-tokens.ts): put them through t() with five translations (found Dec 30, #gifts-5).
- **Tower party, a friend's solo climb won while you were away (Dec 30):** back in the tower, the floor room shows a life spent, as your own account holds nothing of that climb to read the win from (`Town.tsx` `towerBackParty`, `mine: "none"`). The room would have to tell you how the floor ended.
- Etchings: a 1 v 1 left without seeing its end page adds its counts to the next end page's "Item etchings" line (exact fix: the server answers per game, etching_games has its id). Dec 30, accepted.

- (Dec 30) 50 v 50 party in line: friends get no sign for the first 20 s that the leader is away (in the party the seat greys at once).
- (Dec 30) `e2e/crate-banner.spec.ts:219` (the bonus strip's flash) still uses widths 320 and 1280; nearest real sizes 360 and 1366.

- 1 v 1 search: the hopping pawn's crown or medal crosses the "1 v 1" title for a moment at 1920 wide and at 360 x 640 (found by the Inventory helper, Dec 30).
- **Later (Eric, Dec 30):** what to do with duplicate items: "a trade system where you can trade up 5 duplicates". And a safe way to delete an item (right-click and hold are switched off until then). Both his to decide; bring a proposal when he asks.
- **Next PR that touches e2e/helpers.ts:** in `asServerAdmin`, fail at once when repeats share the one admin address (found Dec 30 by the Back sweep's author, 6f6f8816b, unpushed):
  `if (test.info().repeatEachIndex > 0 && test.info().config.workers > 1) throw new Error("A spec file has one admin address: run --repeat-each with --workers 1.");`
- **Test fault, boss-smoke Chandy (phone; #1944's run, Dec 30, passed on the retry):** the test waits for his lock-on, which comes only with his first capture. It offers him a bishop (1.e4, 2.Ba6), but at his level he may leave it; after four of your moves the test presses his ultimate, the pawn loses the Dodge, and the battle is over with no lock seen. Fix: give his test switch (`power=lockon`) a start where he's sure to take, or have the test play on for a capture before it presses the ultimate. Not caused by any change open now.
- **Test fault: back-into-match.spec.ts:534 "a phone asleep in Squads wakes"** (cause read Dec 30, #1955's run): it sleeps the phone 7 s and expects a message to have waited; a quiet 7 s has none. Fix: after the 7 s, stay asleep until one is held (`held.length > 0`, 30 s at most), then wake. The next test-only PR takes it (the same line, :508, for the 50 v 50).
