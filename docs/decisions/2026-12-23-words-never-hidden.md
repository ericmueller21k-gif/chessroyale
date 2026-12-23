# A boss's words are never hidden while he leaps (Dec 23)

The end-to-end run of #1694 caught Sawyer's "Measure once, cut twice!" gone after 1 of its 4.2 seconds. It is a real bug, on `main` since
Dec 4: while a moment draws a boss on the board his words follow him there, and with no room by his head (his leap home passes the
screen's top) they were hidden while their time ran on. His split comes sooner against a weaker Sawyer, so the test met it.

- With no room by him, his words now stand at his own spot, where he is about to land. Nothing hides them.
- This replaces Dec 4's "they wait, hidden, until he's back". His words still follow him wherever there is room (Eric, Dec 4).
- `e2e/boss-speech.spec.ts` holds it for Sawyer's split and Big Boy's bounce, every frame.
