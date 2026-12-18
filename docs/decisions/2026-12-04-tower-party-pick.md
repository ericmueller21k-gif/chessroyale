# A party floor that never ended: the test's fixed move (Dec 4, 2026)

`e2e/tower-party.spec.ts` "friends in your solo climb" sometimes waited 120 s for floor 3's win that never came (CI run 47398654170 on
#1248; brief `notes/briefs/tower-party-pick-lost.md`). The brief asked whether a real party's floor could stall the same way. It can't,
and the server needed no change.

- **The cause was the test's move.** `winFloor` played a fixed `e2e4` after the admin's 🏆. A floor's bosses are dealt at random, and
  Big Boy's snack takes the crowd's d2 or e2 pawn before move 1, so on half his floors `e2e4` was illegal. The server refused both picks,
  as it should. Each page still showed its own pick as in ("Your pick is in. 1/2 picked" counts your own pick on your page), so it looked
  like one pick had been lost. The floor then waited out the team's 600 s clock. CI's failed floor was Big Boy and Hollow, the crowd's
  first move still to play. Locally, 3 floors in 30 had the e2 pawn gone, and the server log showed both `e2e4` picks refused as
  illegal on each of them.
- **The fix:** `winFloor` reads the position and the allowed moves from the page and plays a move the board takes (`pickMove`), the same
  for every page, as the other boss specs do. No check was loosened.
- **Why no game bug:** the board offers only legal, allowed moves, a premove plays only if it's still one of them (`premoveQueueTurn`), and
  the view's allowed list is the server's own (`sideCrowdAllowed`). The lobby's pick counting, the 🏆 with two bosses and the floor's end
  all behaved correctly in 2,140 simulated two-boss floors with the 🏆 pressed at different moments (1,640 of them with the lobby rebuilt
  from its record at every event, as the Durable Object does, 1,440 of them Big Boy and Hollow) and in every local run of the spec.
- **The second kind of failure was the repeat itself.** "The move was played but the 🏆's win didn't happen" came only from repeating the
  spec with several workers at once. `asServerAdmin` gives a file's tests one admin address, so each copy took it from the copy before;
  the server then refused that page's 🏆 (`admin` false on its socket) while the page still showed it pressed. CI runs a file's tests one
  after another, so it never happens there. Repeat a spec that makes an admin with `--workers 1`.
- Checked: the test 30 of 30 with `--repeat-each 30 --retries 0 --workers 1`.
