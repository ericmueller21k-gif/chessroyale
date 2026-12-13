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
  4th turn (`cycloneFrom` is the earliest). Measured on the boss kit's battles only; a raid sim of how often it comes in real games is
  not done. The alternative, fakes the engine never sees, would have shown the real one to every device that runs the engine and broken
  the judge (moves legal on the board and not in the engine's position).
- **The pick.** The host's engines score the piece standing alone on its own square and on each square of its room (him to move, its own
  moves left out, at `bounceScreenNodes`: what the hold will make of it), and send the scores, never a pick; the server (solo: this
  device) checks them against its own list and picks: the two best within `cycloneGain` (1 pawn, the Big Bounce's measure: Eric's
  "slightly better"; past it, the smallest gains), the real one on the best of the three, staying put on a tie. The fakes are the next
  best squares, so they look like places the real one would go. Known limit: anyone who runs an engine on the three single-piece
  positions can guess the best; nothing on a screen or in the view says which is real.
- **Its squares.** Empty squares a legal move of it lands on now (no capture, never the en passant square), from which neither king is
  attacked with its own square left (so no square gives check, and nothing of his stood behind it on your king's line); not a piece
  pinned to his king; never while his king is in check; castling with a rook taken off its corner is gone whichever one is real.
- **The hold and danger (changed from the brief's "the engine's loss").** The real one may move while held only when taking it would win
  you `cycloneDanger` (2) pawns or more in the exchange on its square (`cycloneExposure`: its value undefended, its value less your
  cheapest attacker's defended; the fakes block lines but never defend), or when he has no other move. A rule, not an engine search:
  the same on the server, the host and solo, no second engine round trip each turn, and the host's request never shows which square is
  held for real (all three are held alike until then).
- **The fakes leave** after his move once the hold is over or the real one has moved, and at once (the start of his turn) when you take
  the real one. Only into a position a game can have (`cycloneVanish`: no king newly attacked); otherwise they wait for the next chance.
  A fake forced to move (his only move) keeps being a fake on its new square. They vanish while the quiet around an ultimate holds: an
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
  debris. Near the board's top it's drawn smaller within the room measured above the board, and on a computer's top rank stands just
  below the piece (the window's top is there). His lines are placeholders for Eric. Nobody has listened to the five sounds yet: they were
  checked by their numbers only (under a move's loudness).
