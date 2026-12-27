# Bramble, the honey bear: design (Dec 27, being made with Eric)

**Look (locked):** the shaggy bear with the glass honey jar and the blue wand. **Name (locked):** Bramble. **Ride:** the blue wand, dripping honey, you sit on it (A handle or B ring: mockup).

**Honey bubbles (Eric's):** "in one hand he holds a pot of honey, the other hand he's got ... those like things that you dip in bubbles to blow it ... turns into ... a golden looking like honey piece of a bubble of like a chess piece, and then it starts like flying across the board, and then most of the time it just like pops ... every minute", "a never-ending thing". On the battle's clock, holding nothing up.
**What lands (Eric, ~20:30Z, word for word):** "Yeah, you can have the honey dry up in 4 turns. That's fine. And then, yeah, for his every minute when he blows a piece or whatever, it's a pawn, we'll just say like 80%, and then split the other just between. It doesn't need to be more than a knight, or a knight and a bishop can be 15% split, and then a rook can be 5%, and no queen needed. And then it should on average give him every game, well, I guess it depends on how long you play for. I would say the first piece is always a pawn, though, no matter what. And in most games, if it's like a 10-minute game, it should be about a pawn and a half. I don't know. Like, it shouldn't be much, since he's also winning one of your pieces back."

So: of the bubbles that land, 80% pawn, 7.5% knight, 7.5% bishop, 5% rook, never a queen; the first to land in a battle is always a pawn. Target: about 1.5 pawns' worth over 10 minutes. About 1 bubble in 8 landing gives that (worked out: 1.22 pieces, 1.46 pawns' worth, nothing at all in 26% of battles). Director's calls (told him): at most 3 land in a battle; no ninth pawn (the engine refuses one), nor a piece his missing pawns couldn't have become, so one lands only once he has lost something: the sim tunes the chance so the average still comes out near 1.5.

**Ultimate (Eric, ~20:20Z, word for word):** "his ult is he kind of slashes in, or like he basically, or maybe he just throws little honey pots. Or he does like a painting stroke with the thing and it leaves like a big stroke of marks, but then a ton of like 10 spots near your pieces get marked. And then the first time you put one of your pieces on one of these marked spots, your piece gets drenched in honey, and then he momentarily transforms into like a crazy looking like bear with like, you know, white like eyes and like big teeth and like looks scary. And then he goes and he hunts your piece, and he just like grabs it and just like devours it because he loves honey, you know, and then he goes right back to his cute self."

**Changed by Eric (~20:25Z), word for word:** "Actually, let's do it like a honey trap where it takes on the shape of like a honeycomb almost style on the board. So it's like an alternating pattern, and it spreads like a big part of the board, like a 6x6 in the center or something. And then when you do put your piece on one of it, all the honey, like, you know, it all comes together like a net and like captures your piece and engulfs it in honey. So then it's clear that this is only like a one and done capture thing."

So: one sweep of the wand lays a **honeycomb over the middle 6x6** (b2 to g7), every other square, 18 in all, joined by thin strands. The first piece of yours to move onto one: every bit of honey on the board pulls in to it like a net and seals it; then he turns wild, hunts it, eats it, and is cute again. The honey is gone with it.

Director's calls (told Eric; the numbered ones after 5 are for the rules brief):
1. A piece already standing in the comb is safe until it moves; moving onto a comb square is what springs it, a capture there too. The comb lies under pieces.
2. Every other square is one color of square: the light or the dark ones, whichever hems you in more while call 6 holds (one bishop of yours will hate it, the other won't care).
3. If nobody springs it, it dries up after 4 of your turns.
4. Your king can't be caught: he walks through, and that one cell is wiped.
5. Eaten after your move and before his; he still plays his move. His own pieces never mind the honey.
6. Always at least one sound move that touches no comb square, the engine's check as with his other kin (Candle, Cyclone); in check, one that gets you out. Never a position no game can have (a piece whose loss would leave the side not to move in check waits, drenched, until it can go).
7. The judge counts a piece that will be eaten as gone (as the Candle's). One ult of his at a time; the usual quiet around it; the warning a turn before.

**Everything a boss needs is now settled** (look, name, passive, ultimate). He may still add more ("I'll work on his other stuff after that").
