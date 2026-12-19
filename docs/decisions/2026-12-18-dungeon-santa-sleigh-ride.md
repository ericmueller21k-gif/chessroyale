# Santa's Ultimate Sleigh Ride (Dec 18)

Eric's brief (Dec 17): two of Santa's pawns and one more piece ride his sleigh to new squares, and "the new position should
give Santa a small edge, never a crushing one". Eric, Dec 18: "it's got to have reindeer ... 2 reindeer next to each other
that pull it", and Santa "grabbing the reins".

What we chose:

- **Who rides.** Never his king or his naughty pawn (the hats' rule would ride on where the sleigh sets it down). The nice
  pawn stays off too (changed Dec 19, the director's review: the engine scores plain chess and can't see a shielded pawn's edge).
- **Where they land.** Empty, quiet squares in your half. Pawns on his fifth rank, his sixth one time in four.
- **The pick.** The engine's, among 48 seeded rides: nearest a gain of 100 centipawns inside 60 to 150, else the nearest
  below, down to a ride that costs him 60. Never past an edge of 250.
- **When nothing fits, nobody rides** and the sleigh crosses empty. The plan had the riders hop one rank; the hop is now only
  for a device with no engine answer.
- **Measured** on 54 open positions: a ride in 46, 27 in the band, about 1.7 s on one engine thread. The whole search is capped
  at 4 s (`rideTimeMs`; Dec 19, the review: the proper look had no cap), and the lobby waits that much longer for the host. Four times deeper, 11
  of the 46 cost him, 3 passed 250, one was crushing.
- **On screen** the rig is one box moved by one animation a leg, built once per beat. He settles into his seat from just above
  it and riders meet their seats on the rim (Dec 19, the director's browser check: he dropped in from well above and showed
  legless over the near side, and a drop's first frame drew over it). No new animated property came with either. The second
  browser check, Dec 19: a dropping rider was still drawn across the hull for half its drop, so the rig is now two boxes in one
  place under the same animation, with a drop between them; and the dock's line waits for the first landing.
- **No red nose**: the reindeer have dark noses (the legal-calls note, Nov 30).
