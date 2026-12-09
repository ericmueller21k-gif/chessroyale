# Back into the tower with no wait; the town loads under its card at the door (Dec 9, 2026)

Eric (Dec 8-9): back from a tower floor was "super laggy", then his design: load the floor room and the lobby quietly while the result
shows, open them with no loading bar, never load the town in the background, and show the town's card as you walk out of the door.
Calls: the quiet load (`tower-ahead.ts`) paints a slice a frame, and only rooms whose art module has already run on the page (a cold one
is one 0.14 s task on a phone; after a reload mid-floor the room opens under the card instead). Result screen, phone 4x: no long frame
from it (warm). A room opened straight in lifts its black or card only once its frames settle. `?report` shows each card's next 10 s.
