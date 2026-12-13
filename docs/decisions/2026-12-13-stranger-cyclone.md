# The Stranger's Cyclone (Dec 13, 2026)

Eric, Dec 13 (trimmed): "The second time you run into him, he no longer freezes then burns your piece ... one of his pieces copies itself
twice, but they're both fakes. The real one may or may not have moved to one of the new fake positions ... if it's already in a good
position, we keep it there, but maybe it gets shifted to a spot that's slightly better, or attacking one of your pieces, so you kind of
panic ... there's no way to know which one's the real one. If you capture one, a poof sound like it was a fake ... he says something like
'not that one', or 'close' ... [the fakes] just sit there ... let the engine think that they're real pieces ... twice a game ... he tries
to avoid moving the real piece for a few turns ... the game pauses for a second."

What was built is in `docs/areas/bosses.md` (the Stranger's row, "The Cyclone's scene") and `battle-tower.md`. The director's calls held
(the brief, `notes/briefs/stranger-cyclone.md`), with these of the helper's:

- **Where.** `BATTLE_TOWER.bossFloorPowers` is keyed by boss, `{ stranger: ["frostfire", "cyclone"] }`, as `bossFloorUltimates` is
  (the brief wrote a bare list); `floorPower` takes his floors in order, the last entry repeating: floor 10 Frostfire, 20 to 90 the
  Cyclone. The test switch `?power=frostfire` keeps Frostfire on a Cyclone floor, for its tests.
- **The engine's count (changed from the brief: a hard limit).** Stockfish 19 refuses a position with more pieces than promotions could
  have made (`stockfishRefuses`), and a refused position ends its process. Two copies of his queen with all eight of his pawns are such a
  position, so "fakes are real pieces to the engine" works only where his count has room: two of his pawns gone for his queen, a rook's
  or a bishop's one of that kind gone and a pawn (or two pawns). The Cyclone takes the first of queen, rook and bishop whose copies fit,
  and waits when none does. A boss battle starts from the opening position, so the first Cyclone comes once he has traded, not on his
  4th turn (`cycloneFrom` is the earliest). Measured by the review (`notes/review-stranger-cyclone.md`, S3): over the repo's 10,187
  master positions it fits in none with 31 or 32 pieces, 0.3% with 30, 35% with 28, 69 to 78% with 26 or 27 and about 90% with 25 or
  fewer (the piece: queen 70%, bishop 28%, rook 2%); in 24 engine games (Stockfish lite at 4k nodes, the boss as Black) every game got
  one, the first after crowd move 13 at the median (8 to 30), and from move 4 on 60% of his turns fit. With the 60-move cap and
  `cycloneEvery` 12, both come in a full battle; a short one may see one or none. The alternative, fakes the engine never sees, would have shown the real one to every device that runs the engine and broken
  the judge (moves legal on the board and not in the engine's position).
- **The pick (changed in the fix round: the review's B1 and B2).** The host's engines score the piece standing alone on its own square
  and on each square of its room (him to move, its own moves left out, at `bounceScreenNodes`: what the hold will make of it), and send
  the scores, never a pick; the server (solo: this device) checks them against its own list and picks the two best squares within
  `cycloneGain` (1 pawn, the Big Bounce's measure: Eric's "slightly better") of staying put, either way. Which of the three is real is
  the server's draw from the battle's secret seed (`powerRoll(seed, "cyclone-real", crowd moves)`; the seed never leaves the server),
  so each is real a third of the time whatever the host's scores say, and the two new squares are listed a1 first after its own, so
  the order (the view's `landed`, the event's `squares`, the scene's fling order) says nothing either. The first build put the real one
  on the best of the three and listed them best first, so the host knew it exactly from its own scores, and anyone reading the
  WebSocket could tell the last square was a fake. The window is both ways (a call of the fix round, the review proposed the upper
  cap only): a uniform draw puts the real one on either new square two times in three, so neither may be a square that loses him his
  piece (scored with its own moves left out, a square your pawn attacks scores about a queen worse). When fewer than two squares fit,
  the Cyclone waits a turn instead of using squares past the cap: measured with Stockfish at `bounceScreenNodes` on 150 master
  positions where it fits, 135 (90%) have two. Known limit: anyone running an engine knows the three squares are good ones for him;
  nothing tells them which one is real.
- **Its squares.** Empty squares a legal move of it lands on now (no capture, never the en passant square), from which neither king is
  attacked with its own square left (so no square gives check, and nothing of his stood behind it on your king's line); not a piece
  pinned to his king; never while his king is in check; castling with a rook taken off its corner is gone whichever one is real.
- **The hold and danger (changed from the brief's "the engine's loss"; made blind in the fix round, the review's B3).** All three stay
  where they are until the fakes vanish, decided from public facts only: on the turn the Cyclone lands none of the three moves, and from
  his next turn any of the three may move whose exchange would lose him `cycloneDanger` (2) pawns or more were it the real one
  (`cycloneExposure`: its value undefended, its value less your cheapest attacker's defended; the other two block lines but never
  defend). When he has no other move, the limit lifts for all three. The first build released only the real one when it was in danger
  or once the hold was over, so the host's `allowed` list (and every checking device's) showed which square was real. A released fake
  that moves stays a fake on its new square. The crowd learns something only from his move itself: if the real one moved, the fakes
  vanish after it. A rule, not an engine search: the same on the server, the host and solo, with no second engine round trip each turn.
  Nothing moves on the landing turn so that the three, freshly placed, never jump at once; in real play they land on squares within a
  pawn of staying put, so they are rarely in danger then anyway (the test switch's fakes are, on purpose, so a test can take one).
- **The fakes leave** after his move once the hold is over or the real one has moved, and at once (the start of his turn) when you take
  the real one. Only into a position a game can have (`cycloneVanish`: no king newly attacked); otherwise they wait for the next chance.
  A fake that moves (in danger, or as his only move) keeps being a fake on its new square. They vanish while the quiet around an ultimate holds: an
  ending, as a freeze's or the dark's.
- **How a capture of a fake is scored.** Your moves are judged on the position the engine sees, fakes included, so taking any of the
  three scores exactly as taking a real piece would: a fake costs you nothing and gains you nothing against the real one. Since nobody
  can tell them apart, scoring a fake's capture lower would punish a coin flip, and higher would reward one. It isn't his material: his
  `material` counts the fakes only while they stand, so taking one neither fills his rage meter nor plays his block, and QUEEN SLAIN!
  never plays for a fake queen. While fakes stand, your moves don't count toward fair play (`powerTurn`), and the God King's Last Stand
  sits out (`bossStops`).
- **Numbers.** `cycloneFrom` 4, `cycloneEvery` 12 (about a dozen turns between the two), `cycloneMax` 2, `cycloneHold` 3,
  `cycloneDanger` 2, `cycloneGain` 1.
- **The test switch** starts on a fixed position (`CYCLONE_TEST`, the boss two pawns down so his queen's copies fit; his queen's only
  squares are ones your knights reach), the Cyclone at his first turn, the real one always on its own square so a test knows the fakes.
  A unit test proves it over every first move and every reply (LESSONS, Folio's Draft). The e2e uses the switch; floor 20's mapping is
  in the unit tests.
- **The scene** is 4.7 s after its banner (Eric's "pauses for a second" read as "the game waits while it plays"; Gravity Well's is 9.3,
  a passive's is shorter): the finisher's hop to just behind the piece, his spin as the green twister rises round him, the three pieces
  flung out, the wind-down, the hop home. Drawn offline in the storm's pixel size and dithering in a green lightning palette with board
  debris. Near the board's top it's drawn smaller within the room measured above the board up to the boss bar's bottom edge (the fix
  round, S2: the first build measured to the window's top, so a back-rank twister covered "The Stranger" in a phone's bar), and past
  that stands just below the piece. His lines are placeholders for Eric. Nobody has listened to the five sounds yet: they were
  checked by their numbers only (under a move's loudness).
- **The dock's words (the fix round, S1)** are measured whole in every key size; the narrowest is the small phone (360 × 640), with
  167 px after "Stranger:", which holds about 12 characters: "One is real." as it lands, "It's a fake." for a fake taken and "Fakes
  fade." as they vanish. The first build's ("One piece became three.") was cut on every phone and at 900 × 700. The test holds them to
  12 characters. (Gravity Well's "Pieces pulled in." and the storm's "The square burnt." are cut at 360 × 640 too; not changed here.)
