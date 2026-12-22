# Your pawn is made big once and only shrunk (Dec 22, 2026)

**Eric, Dec 22:** "It keeps getting fixed and it keeps reverting"; then, "whenever you zoom out, it won't look blurry no matter what."

- **Cause:** one 160 px picture, stretched 0.5 to 2.1 times. His still is 1.25 times, copied nearest.
- **Fix, his idea:** your pawn, items and ride are made once as big as the closest view needs and shrunk by averaging, on the street, in rooms and
  in the maze.
- **Compared with making them again at each size:** as sharp to the eye, with far less code. It takes more memory: 42 MB for his rider,
  not 5 to 17.
- **At most 640 px a pawn (my call):** a 2000 px window at a pixel ratio of 2 would take 95 MB and overfill the GPU's pages. There the closest
  views still enlarge you, up to 1.3 times on the street and 1.8 in a room.
- **Frames cut to what's drawn, tilted pawns turned as shapes (my call):** for everyone, the code being shared.
- Replaces your pawn's part of [Dec 9](2026-12-09-figures-sharp.md) and [Dec 17](2026-12-17-figures-sharp-down-to-half.md).
