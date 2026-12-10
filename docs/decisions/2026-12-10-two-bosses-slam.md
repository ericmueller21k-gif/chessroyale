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
