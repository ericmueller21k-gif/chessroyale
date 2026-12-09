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

- (Dec 8, #1338 review follow-ups, small) alfil.test.ts:294-306 Tusks test: cast, crowd takes a glowing pawn, assert tusksCasts 1, next cast 2, then null. docs/decisions/2026-12-08-alfil-caps.md:7 "greyed" -> "grayed". Fold into the next Alfil/boss PR.

- After #1333: multi-page town specs hold idle towns by default (one helper in e2e/helpers.ts, as town-chat and town-ranked do by hand): the cause behind 5 CI slowness failures Dec 7-8.
