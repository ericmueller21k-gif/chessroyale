# Auto Chess, puzzles, replays and watched games keep 7 px too (Dec 30, 2026)

The rest of Eric's rule in [2026-12-30-board-edges.md](2026-12-30-board-edges.md). Calls made while building:

- Auto Chess counts the 7 px from its gold frame. The pieces taken have a line of their own between your row and the action box, with its room there in every step; a pawn that cashes in was not taken.
- On short phones (360 x 640) the fight's and the result's words are a size smaller to make room for that line. In another language they take the English words' room, in smaller letters if they are longer.
- A puzzle shows no pieces taken. Its line gets smaller letters and stars on a small board instead of running past it. The stars and Retry's arrow are drawn, because a letter's height differs from font to font.
- A replay shows the pieces taken by the move you are looking at. The move list of a 50 v 50's review leaves them out, because it keeps no game before each move.
- A watched 1 v 1 has them beside each clock, as in play.
- A bought board's frame is 4.5 px at most over and under a puzzle's and a replay's board, as in a match. The page's background hid it there; it shows whole now.
