# Two bosses: the Slam on a shared floor, and front right / back left (Dec 10, 2026)

Eric, testing PR #1349 on floor 3 (Alfil and Big Boy, a computer window): "elephant ulted and didnt even do the animation why would it
ever be different than in a normal game with him?" and "the rotation with 2 bosses should keep the back left front right … it should be a
back and forth rotation with 2 bosses not like a circle like with 3".

- **The cause of the missing Slam:** a moment that plays on its own screen checks "the last event is mine" (`MomentUi.own`). On a floor of
  several the view's events are every boss's, the one in focus first, and Big Boy's tower step adds an event every turn, so the last
  event was his and the Slam was filtered out (its shadows, drawn by the board layer, still showed). Fixed at the cause: `momentsOf` asks
  each boss's own part with only his own events. The same flaw hid Alfil's Tusks and could hide a Dice Block's landing (pushed on the
  boss in focus, then followed by the others' events). Big Boy's Bounce, Boingo's funhouse and Hollow's and Dash's extra moves used checks
  that happened to hold; they now go the same way.
- **Two bosses:** no ring. Front on the right where a lone boss stands, back on the left behind his shoulder; a turn trades them along two
  short bows (the one going back passes on the left, the one coming forward on the right, never past the front place), the next trades
  them back. Three or more keep the ring. Calls made: the places are fixed for the floor from the widest and tallest boss on it, so
  nobody shifts when a smaller boss comes to the front; and the back place is raised by half the tallest boss's height, because the room
  left of the board is about one figure wide at every window (the side menu takes the rest), and side by side the back boss was hidden
  but for Big Boy's lollipop.

## The sweep (Eric, Dec 10: "every boss ult needs to work in the battle tower ... all steps of it work like they do in normal boss games")

- **Second cause, a computer's:** a boss's cast on a computer plays in place on his figure (`playInPlace`); a shared floor draws its own
  figures (TowerBar.tsx `Figure`), which looped the idle and never read it, so no boss's cast animation or its sounds played on a computer
  floor of several. Fixed there: a run names its boss and his tower figure plays it (`inPlaceRun`).
- **The check that keeps it fixed:** app `tower-boss-screens.test.ts`, every boss the tower deals (`towerPool`), his ultimate battle on floors
  of two and three with a Dice Block rolled every turn; the screens' view of each boss against his alone, at every step. It runs in `check`
  on every PR (about 17 s). With the first fix taken out, all 15 bosses fail (on floors of two: Alfil's Slam and Tusks, Chub & Chirp's Pawn
  Bounce; on floors of three: every Dice Block landing).
- **Why the earlier tests missed it:** the boss kit checks a side's rules (positions, marks, steps) on every pair, never what the screens make
  of the side's view; the tower's e2e floors used bosses whose powers never play on a screen of their own and checked their figures for
  presence, not for animation.
- **The intro on a shared floor:** Big Boy eats his snack on any floor (the rules run every boss's opening), but the screen showed it only
  when he was dealt first, so a crowd pawn was simply gone; Hollow's claim and his Lights out read the boss in focus the same way. Each now
  reads its own boss's part and names him the caster (Boss.tsx).
- **The Dice Block (Eric's "nothing happened ... lagged for 5 seconds", "popped up for a split second then gone"):** the same first cause.
  Its landing goes on the boss in focus's events and the others' come after it, so its own screen never played: the server waited out the
  moment while the screen showed nothing, and the waiting cube vanished as the roll landed. Fixed with the Slam; the screens check rolls one
  every turn on a floor of three. The "four dice left on the board" in his screenshot are Big Boy's toy blocks (numbered tiles scattered
  after his tower topples), as in his own fight. Real play allows one roll a floor; `?unlimited=1` one more each turn once the last landed.
- **Found, not changed:** a shared floor's figures play their casts now, but not a lone boss's other beats (his move, a capture, a hit, his
  check, his win or loss): the tower draws them looping the idle. That is every boss at once on a turn, a call for the director.
