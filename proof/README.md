# Finding a marked thing again in a newer build

`proof.mjs` takes notes on things in an old build of the game and looks for them in a newer one, with `find-element.ts` from `part3.patch`.

- Old build: 07493e37c (December 24). New build: part 3's work on January 1.
- `proof.json`: every note, and what was found for it. It holds all 12 screens (1,201 rows). The reported numbers (973 notes, 967 found, 847 sure) leave
  out the two screens the old build didn't have.
- `duel-win-notes.json`: the notes of one screen, a won duel on a phone.
- To run it again: put it beside two checkouts named `week` (old) and `move` (new), each with its packages installed, then `node proof.mjs`.
