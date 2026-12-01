# Our own chess pieces (Dec 1, 2026)

Eric: "Why don't we just make our own chess pieces? ... They should look similar to the ones we have now." The cburnett set
is gone: one script, `scripts/pieces/build.mjs`, draws all twelve (Staunton shapes on a shared two-step plinth, our own knight,
mitre cut; after Eric's notes on the first sheet, the pawn on today's proportions and the queen and king on today's
Staunton silhouettes with our own bands, balls and cross; Eric picked sheet 2 over a sparer sheet 3, less the white king's lobe
rims (the black king keeps them) and the line where the queen's points meet her body; sheet 5 is the final set), Alfil's elephants and the gold pieces on our bases, and the autochess stars' shapes;
a test holds every file to it. Calls made: the pawn keeps the item anchors exactly (head, neck 34, foot), so no hat, ride or
town tag moves (`PAWN_BASE` replaces three tests' parsing of the old path); Tiger's QUEEN_ART stays 0.772 (ours measures 0.793,
within 3%; changing it would move the pump's bar on a computer); the FAQ credit and the pieces' notice go.
