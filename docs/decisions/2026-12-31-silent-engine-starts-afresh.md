# A Stockfish that goes silent is started afresh (Dec 31, 2026)

A Stockfish worker that dies in the middle of a search (a phone short of memory) says nothing. Forced on the real build, every solo battle
stood on "scoring" or "… is thinking…" for good.

- **One place:** `UciEngine` (`packages/chess/src/uci.ts`), so every mode has it. The engine starts afresh and does the whole search again.
  A dozen positions give the same numbers on a fresh engine, a used one and one started afresh.
- **How long silence lasts first:** Stockfish can go almost a whole search without a line (up to 249,507 of 250,000 nodes over 120 positions),
  so the wait follows the search's nodes at a very slow phone's speed: 10 s at least, 30 s at least the second time.
- **Silent twice:** solo's next engine does the search. With none left, or none finishing a search for 20 s, the page to reload shows and
  the battle is kept: about a minute in all, however many engines the device has.
  The Hidden Boss's room isn't kept, so that battle is lost.
