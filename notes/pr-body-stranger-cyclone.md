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
  `cycloneGain` (1 pawn) of staying put either way, and draws which of the three is real from the battle's secret seed. Which is real
  lives only in his server-side state, never in the view, any message, the squares' order or the moves he's allowed (fix round below).
- **The fakes** are real pieces to the rules, the engine and the judge. All three are held alike (`bossStops`): none moves on the turn
  it lands, then any whose exchange would lose `cycloneDanger` (2) pawns were it the real one may move. After `cycloneHold` (3) of his
  turns the fakes left vanish after his move (only into a legal position, else they wait). A fake you take vanishes in a poof; the real one taken, the rest vanish at once.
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
- On floors 20 to 90, once he has traded enough: the CYCLONE! banner ("Only one of the three pieces is real"), the scene (the game
  waits about 5 s while it plays), then three of his queens (or rooks or bishops). Taking one that's a fake: a green poof and his line. A few turns later the fakes left vanish the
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

### Fix round (the review of #1401: `notes/review-stranger-cyclone.md`)
Main merged in first (#1400). Every leak of which piece is real is closed, and each blocker has a unit test that fails on the first
build and passes now (checked by running the new tests against the old `stranger.ts`).
- **B1, the order:** `pickCyclone` lists the two new squares a1 first after its own, so `landed`, the event's `squares` and the
  scene's fling order say nothing. Test: g5 scoring above f6 still gives `["d8", "f6", "g5"]`, and the floor-20 battles check it.
- **B2, the host's scores:** the server draws which of the three is real from the battle's secret seed
  (`powerRoll(seed, "cyclone-real", crowd moves)`), never from the scores. Call of mine (decision note, "The pick"): the two squares
  must be within `cycloneGain` of staying put *either way*, and when fewer than two are, it waits a turn. A uniform draw puts the real
  one on a new square two times in three, so a square where it would be lost (your pawn attacking it) must never be one of them; and
  squares past the cap would tell the host they're fakes. Measured with Stockfish at `bounceScreenNodes` on 150 master positions where
  a Cyclone fits: 135 (90%) still get one. Tests: 600 seeds with the same scores give each of the three a third of the time (each over
  160); floor-20 battles over 8 seeds put the real one where the seed's draw says, on all three indexes.
- **B3, `allowed`:** `cycloneHeld` decides from public facts only: all three held until the fakes vanish; none moves on the turn it
  lands; from his next turn any of the three may move whose exchange would lose `cycloneDanger` were it the real one (the other two
  never defending); with no other move, the limit lifts for all three. The landing-turn hold is a call of mine: the test switch's fakes
  stand on squares your knights take, on purpose, and in real play the three land within a pawn of staying put, so they're rarely in
  danger then. A released fake that moves stays a fake. Tests: `bossAllowed` is identical with the real one on each of the three
  (held, in danger, the landing turn, no other move, the test switch's own position), and the battle test checks the free squares turn
  by turn (the test switch's fakes are freed from his second turn).
- **S1, the dock:** measured in the browser, the small phone (360 × 640) has 167 px after "Stranger:", about 12 characters, so even 17
  didn't fit there. Now "One is real.", "It's a fake." and "Fakes fade.", each measured whole there (and on every larger size); the
  test holds them to 12. (Gravity Well's "Pieces pulled in." and the storm's "The square burnt." are cut at 360 × 640 too: not changed
  here, worth a light-lane follow-up.)
- **S2, the twister and the bar:** `roomAbove` measures up to the boss bar's bottom edge. On the key-sizes sheet the twister stays
  below the bar at every size; "The Stranger" and the moves left are clear.
- **S3:** the review's numbers are in the decision note in place of "not done".
- **S4:** #1399 isn't on main yet, so its guard doesn't exist here: whichever merges second adds `STRANGER_CYCLONE_LINES` (at least 4)
  and `STRANGER_POOF_LINES` (at least 3) to `packages/app/test/boss-lines-count.test.ts`.
- **Nits:** N1 the double blank line is gone; N2 "What players see" says the game waits about 5 s.
- **Docs:** the decision note ("The pick", "The hold and danger", the count's numbers, the scene, the dock), the settings comment,
  `docs/areas/bosses.md`, the internal Handbook (regenerated). The players' Handbook line is still true.

**Changed checks (old → new):**
- `stranger-cyclone.test.ts`, the pick: "the real one on the best of the three, staying put on a tie" → "the two best within the cap
  either way, a1 first; the real one by the roll; fewer than two within the cap: none" (squares past the cap were the fallback before).
- `stranger-cyclone.test.ts`, "held": "the fakes always; the real one while held, unless in danger or no other move" → "all three alike
  until they vanish; none on the landing turn; then any in danger were it the real one".
- `stranger-cyclone.test.ts`, the battle hold test: "no move from any of the three for the whole hold" → "none on the landing turn, then
  exactly those in danger; a fake that moved is still a fake".
- `packages/app/test/stranger.test.ts`: the Cyclone's dock words `<= 24` → `<= 12` characters.
- New: the B2 draw over 600 seeds, the B3 `bossAllowed` sameness, the floor-20 seed check (`floorCyclone`, shared with the floor-20 test).

**Run locally:** typecheck (every package and e2e); `stranger-cyclone`, `stranger` (chess), `stranger-lobby`, `stranger` (app) and the
boss kit: 157 green; the Cyclone's e2e on both projects: 2 passed (with the container's Chromium: this machine has no headless shell for the pinned Playwright).
**Stills** (branch `stills/stranger-cyclone`, folder `fix-round/`): a phone with his back-rank twister below the bar and the dock's
"One is real." whole, the poof's "It's a fake.", and the key-sizes sheet.
