# Rush: how the champions are drawn

Dec 31, 2026. The director's calls on the look, and mine on the rest.

- One place draws all that champions do (`champ-fx/stage.ts`). It hears the rules' events, so no champion has drawing code in the board's own file.
- A piece that fights a champion is drawn in front of him, as the director asked. Yours stands lower on the board, so a tall piece of theirs can cover his face.
- The rules wear down whoever presses on a champion, a little each step. On screen he hits back once after each blow he takes, which reads better than a steady drain.
- A champion who looks straight at you is never mirrored: Big Boy's name is on his shirt.
- His ult's strike is held back until its first part lands, so a slowed champion gathers himself for longer.
- `RUSH.champs.on` is false until the pieces have been played alone. Off, the battle draws exactly what the tap version draws (compared frame by frame).
- Pictures are made one at a time before they are needed, only for the champions in the two decks. Made a whole look at a time, one could hold up a slow phone for 0.2 s.
