## The Stranger's Cyclone: his passive on tower floors 20 to 90

Eric, Dec 13: "The second time you run into him, he no longer freezes then burns your piece ... one of his pieces copies itself twice,
but they're both fakes ... there's no way to know which one's the real one. If you capture one, a poof ... 'not that one', or 'close'
... twice a game ... a green lightning twister ... the game pauses for a second."

Boss lane. Branched from `claude/ult-quiet` (#1396), so the Cyclone obeys the quiet around his ultimate; main merged in since #1396 landed.

### What changed
- **Where:** `BATTLE_TOWER.bossFloorPowers = { stranger: ["frostfire", "cyclone"] }` (core `floorPower`: his floors in order, the last
  entry repeating): Frostfire on floor 10, the Cyclone on 20 to 90. His ultimates by floor are unchanged; the Boss Battle picker keeps
  Frostfire. Test switch `&power=cyclone`.
- **The rules** (`bosses/stranger.ts`, his sheet's `cyclone` step, the Big Bounce's kind): at the start of his turn, from crowd move
  `cycloneFrom` (4), `cycloneEvery` (12) apart, `cycloneMax` (2) a battle, never while fakes stand or the quiet around an ultimate holds.
  His queen, else a rook, else a bishop (not pinned, two empty squares it could move to now, none giving check) stands on three squares.
  The host's engines score the piece alone on each square and send the scores; the server checks them and picks the two best within
  `cycloneGain` (1 pawn), the real one on the best of the three (staying put on a tie). Which is real lives only in his server-side
  state, never in the view or any message.
- **The fakes** are real pieces to the rules, the engine and the judge. He never moves one (`bossStops`), nor the real one for
  `cycloneHold` (3) of his turns unless the exchange on it would lose `cycloneDanger` (2) pawns. Then the fakes left vanish after his
  move (only into a legal position, else they wait). A fake you take vanishes in a poof; the real one taken, the rest vanish at once.
- **Scoring:** your moves are judged as the engine sees the board, fakes included, so taking a fake scores the same as taking the real
  one. His material counts the fakes only while they stand, so a fake taken neither fills his meter nor plays his block, and QUEEN
  SLAIN! never plays for one. No fair-play signal while fakes stand; the Last Stand sits out.
- **Changed from the brief, two calls (decision note):** Stockfish refuses a position with more pieces than promotions could make, so
  copies need room in his count (two of his pawns gone for his queen): the Cyclone waits until a kind fits, so the first one comes once
  he has traded, not on his 4th turn. And the real one's danger is the exchange on its square (a rule the server, host and solo share),
  not a second engine search.
- **The scene** (`components/Stranger.tsx` `cycloneView`, 4.7 s after its banner): his hop to just behind the piece, his spin as a
  green lightning twister with board debris rises round him, three pieces flung out of it onto their squares, the wind-down and his hop
  home. The art is drawn offline in the storm's pixel size and dithering (`scripts/cyclone-art/render.py`: twister 25 KB, poof 1 KB).
  Five sounds of his own (spin, crackle, split, wind, poof). Lines: four as the pieces fly ("Which one is me?" ...) and four with a poof
  ("Not that one.", "Close, but no." ...), each within 48 characters (placeholders for Eric).
- Docs: `docs/decisions/2026-12-13-stranger-cyclone.md`, `docs/areas/bosses.md` (his row, "The Cyclone's scene"), `battle-tower.md`,
  the players' Handbook line, the internal handbook.

### What players see
- On floors 20 to 90, once he has traded enough: the CYCLONE! banner ("Only one of the three pieces is real"), the scene, then three of
  his queens (or rooks or bishops). Taking one that's a fake: a green poof and his line. A few turns later the fakes left vanish the
  same way.
- The Handbook: "From floor 20 his Cyclone replaces Frostfire: one of his pieces becomes three, and only one is real."
- Floor 10, the Boss Battle picker and every other boss: unchanged.

### Tests
- New unit tests: `packages/chess/test/stranger-cyclone.test.ts` (19: three squares, no check, legality and the engine's count,
  preference, the pick, the check of the host's answer, hold, danger, poof on capture, the fakes never moved, max 2, vanish, the test
  switch's start proved over every reply, floors, solo and online agree); `packages/app/test/stranger.test.ts` (5 more: beats, sheets,
  board, placement, moments and lines).
- Boss kit: `KIT_EXTRA_TESTS.stranger` gains `cyclone` (its battle lands two Cyclones, a poof and the vanish, Stockfish as referee).
- e2e: one test in `e2e/stranger.spec.ts` (phone and computer, both green locally): the stages in order, the twister's frames from its
  sheet, three pieces flung, his figure and the twister on screen and one of him at a time every frame, the board's queens before and
  after, a fake taken (its poof, his line, its sound, no QUEEN SLAIN!), nothing in the view saying which is real.
- Frame times at a quarter CPU speed on a phone: 95th percentile 16.8 ms, none over 50 ms.
- Changed checks (old → new): none removed or loosened; `queenSlain` and `dueQueenBanner` skip a fake's capture (new branch, no test
  changed).
- Lane: boss. Run locally: every unit suite (app, chess, core, server, anticheat: 9012 green), typecheck, the new e2e on both projects.

### Stills
Branch `stills/stranger-cyclone`: phone (light and dark) and computer stills at each beat, the GIFs at real speed, the key-sizes sheet
(every size: the twister whole, the three pieces flying out), the art's contact sheet. Nobody has listened to the five sounds yet.
