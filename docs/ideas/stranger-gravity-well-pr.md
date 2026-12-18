# The Stranger's Gravity Well (Eric, Dec 10): round 1, the rules; round 2, the look

Lane: **boss** (targeted, plus the boss kit). Round 1 built the rules and a stand-in on screen; round 2 (below, first) drew it.
What is left: `docs/ideas/stranger-gravity-well-next.md`.

## Round 2: the look

### What changed

- **The scene** (`WELL_SCENE`, 9.3 s after its banner; `components/Stranger.tsx` `wellView`): where he stands, he lights a small purple
  orb in his hand and lobs it underhand to the board's exact center, where it forces its way in. Ripples run out from there, one,
  another, then a few building. Black-light beams shoot up out of the board in different directions and a see-through, spinning dome
  swells over the whole board. He holds his hands out wide and pushes them in three times: each push pulses the dome's color and
  lurches the pulled pieces toward their new squares, slipping back a little between pushes. At the final squeeze his hands meet, the
  dome flares and the pieces land. The dome then fades from the board up to its tip. The clock waits throughout.
- **The art is drawn offline in the storm's pixel style** (`scripts/well-art/render.py`: the storm's pixel size, a ten-color palette,
  its dithering pass) and played back from `stranger-well.webp` (279 KB, 36 frames), `stranger-well-orb.webp` (1 KB) and
  `stranger-well-ripple.webp` (21 KB). After Eric's review of the first cut ("not like a solid purple when they pulse out ... a little
  character or texture"), the ripples are rings of the dome's own skin, 12 frames, in place of plain purple circles.
- **His poses** (`characters/stranger.ts`): the orb in his hand, the toss, hands wide, three pushes, hands together. His line for it
  (`STRANGER_WELL_LINES`, placeholders). Its sounds are seven new synthesized pulses on its beats (Eric: "it needs to have like a
  pulse", after the Gator's rifle): the orb thrown, into the board, each ripple, the beams, each push, the squeeze, the fade. They
  were checked by their numbers only; nobody has listened to them yet.
- **The pull lands in its range more often** (rules: `wellFrom`, settings): 48 candidates (16), 6 confirmed (4), and a second look at 6
  more when none of the first 6 is in range. On 24 mid-game positions with real engines the pick was in the 0.3 to 1.5 pawn band 22
  times (15 before, and 5 of those 24 moved nothing before). The search takes about half again as long, still on a device.
- **Words:** the banner's second line "Pieces are pulled toward the middle"; one sentence on the Stranger's line in the players'
  Handbook; the internal handbook regenerated. His card is unchanged (the picker always brings the storm).
- The decisions: `docs/decisions/2026-12-10-stranger-gravity-well-look.md`. The area page: `docs/areas/bosses.md`, "Gravity Well's scene".

### What a player sees

On floors 20, 40, 60 and 80, after the "GRAVITY WELL!" banner, the Stranger tosses a glowing orb into the middle of the board, a purple
dome grows over it, and the outside pieces on both sides are dragged toward the middle as he pushes his hands together. Then he moves.

### Checks changed (old → new)

- `packages/app/test/stranger.test.ts`, the Gravity Well block: "the board holds the position before it ... until its pieces land"
  (held until `squeezeAt` 500 ms) → held until his first push, then the same without the pulled pieces until they land
  (`squeezeAt + landMs`), then the board as it is. Removed with it: `squeezeAt + 600 <= ms`, replaced by the beats' order and the time
  left after landing. New: the beats in Eric's order; the dome's frames from its sheet (and the scene's beats tied to the sheet's
  lengths); its ripples' frames from their sheet; the pull's lurch and slip; his line and its voice. 2 checks → 6. The existing
  sounds check (his own, every one used, quieter than a move, under 1.3 s) now covers the seven new sounds too.
- `packages/chess/test/stranger.test.ts`: new, the second pass (the next 6 looked at when none of the first 6 is in the band; two
  passes at most).
- `e2e/stranger.spec.ts`, the Gravity Well test: "he stays where he stands" was read from the `pm-stay` class → the scene's figure is
  over his own to 1.5 px through the banner and never moves. `well.moves.length >= 3` → the same when the well moved anything (a well
  that finds no position in range moves nothing, and the test has no seed to rule that out). New in it: the scene's stages in order,
  the dome's opening, loop and fade drawn from its sheet, its color pulse, its ripples from their sheet (and no plain ring), nothing scrolled sideways, every pulled piece drawn on its
  way, the dock's words whole on a 360 px phone, one board between before and after, no dome or shade left at your next turn.
- `packages/app/test/boss-bar-same.test.ts` (unchanged): it failed on the first draft of his hands-wide pose, which was 2 px wider
  than a phone's bar has room for; the pose was narrowed.
- No guard test in `docs/rules/eric.md` was edited.

### Tests run

- `npm run typecheck`: clean.
- Unit: `npx vitest run packages/core packages/chess packages/app` and `packages/server`: all pass (the boss kit with them).
- e2e, locally: the Gravity Well test on the phone and desktop projects, both pass. The rest of the spec is CI's.
- Frame times at a quarter CPU speed on a phone (`node scripts/frames-stranger-gravity.mjs <dir> perf`): the well's scene, 95th
  percentile 16.8 ms and no frame over 50 ms in two runs; his storm's scene the same way, 16.8 to 33.3 ms. No `@perf` spec covers his scenes, so none was run.
- Every key size, light and dark, and frame by frame on a phone and a computer.

### Stills (branch `claude/director-notes`, `notes/assets/gravity-well/round2/`)

- `side-by-side.png`: three beats of the well beside three of his storm, on a phone.
- `gravity-phone.gif`, `gravity-desktop-dark.gif`: the whole thing at real speed.
- `gravity-phone-*.png`: the lob, the orb going in, the ripples, the beams, the dome, a pull, the squeeze, the fade.
- `gravity-key-sizes.png`, `gravity-key-sizes-dark.png`: every key size, mid-pull.
- `art-contact.png`: every frame of the dome's sheet, the orb's and the ripple's.
- `gravity-well-sounds.wav`: its sounds at the scene's beats, three times the game's level.

### Not in this round

- A raid sim of his floors' win rates with the well.
- Eric's own sound for it, if he makes one (the synthesized pulses are in until then).
- The dome covers the line under the board and the clock while it is up (the clock waits through the scene).

## Round 1: the rules

### What changed

- **His floors:** every tenth Battle Tower floor is the Stranger's alone, 10 to 90 (was 10, 30, 50). His unlock is unchanged.
- **Which ultimate:** on floors 20, 40, 60 and 80 he brings Gravity Well instead of his storm; on 10, 30, 50, 70 and 90 the storm
  (`BATTLE_TOWER.bossFloorUltimates`, core `floorUltimate`). In the Boss Battle picker he keeps the storm. Test link: `&power=gravity`.
- **Gravity Well's rules** (`packages/chess/src/bosses/stranger.ts`): once a battle, from the rage meter, at the start of his turn. Six
  to ten pieces of both sides on the board's two outer rings are pulled 1 or 2 squares toward the middle onto empty squares. Kings never
  move, nothing is captured, the position is legal, and a rook pulled off its corner loses its castling right. It is picked and checked
  the way the Big Bounce is: 16 candidates from the seed, the host's engines (solo: your device's) pick one 0.3 to 1.5 pawns in his
  favor with the most pieces moved, and the server lands it only if it is on its own list. No engine answer: nothing moves.
- **On screen, a stand-in:** the rage warning names "Gravity Well", its banner plays, then the pieces slide to their new squares with
  the board's own move animation. He stays where he stands, and the clock waits.
- The decisions: `docs/decisions/2026-12-10-stranger-gravity-well.md`.

### What a player sees

On floor 20 (and 40, 60, 80) the Stranger's warning reads "After your move: Gravity Well". After your next move a "GRAVITY WELL!" banner
plays and pieces on the outside of the board, yours and his, slide a square or two toward the center. Then he moves. The dock says
"Pieces pulled in." The orb, ripples, beams, dome and his poses are not in yet.

### Checks changed (old → new)

- `packages/chess/test/stranger.test.ts`: the tower test's title "on floors 10, 30 and 50 alone" → "on every tenth floor alone" (its
  body reads `BATTLE_TOWER.bossFloors`, unchanged). New block, 7 checks: every candidate is a legal position with pieces pulled inward
  (never a king, never off the board, castling and en passant right); the pick favors him and prefers more pieces; the engine's pick;
  a `?power=gravity` battle (warning, the well once, no storm, Frostfire waits); solo and online agree, and a position off the list
  moves nothing; which ultimate on which floor (20 and 40 the well, 10 and 30 the storm).
- `packages/chess/test/boss-kit-lib.ts`: `KIT_EXTRA_TESTS` gains `stranger: ["gravity"]`, so the kit plays a Gravity Well battle with
  its invariants after every step. No check removed.
- `packages/app/test/stranger.test.ts`: new block, 2 checks (the board held on the position before it until the pieces land; its own
  screen, the warning's name, the dock's words short).
- `e2e/stranger.spec.ts`: one new test (the warning's name, the banner, the board before and after, he stays, the battle goes on).
  Written but **not run locally** (this box has no browser where the e2e config looks for one): CI's run is its first.
- No guard test in `docs/rules/eric.md` was edited.

### Tests run

- `npm run typecheck`: clean.
- Unit: the core, chess, app and server suites all pass (`npx vitest run packages/core`, then `packages/chess packages/app
  packages/server`). The internal handbook's tests were run again after its Gravity Well lines went in.
- The boss kit (`packages/chess/test/boss-kit.test.ts`): passes with the new Gravity Well battle.
- Frame by frame with real taps: `node scripts/frames-stranger-gravity.mjs <dir> phone|desktop|sheet` (new).

### Stills (branch `claude/director-notes`, `notes/assets/gravity-well/`)

- `gravity-phone.gif`, `gravity-desktop-dark.gif`: the whole thing at real speed.
- `gravity-phone-*.png`, `gravity-desktop-dark-*.png`: the warning, the banner, before the pull, mid-pull, landed, your turn.
- `gravity-key-sizes.png`: every key size, mid-pull.

### Not in round 1 (done in round 2 unless listed above)

- The look (round 2), his line and sounds for it, and his poses.
- His card's power words and the players' Handbook still name only the storm.
- No sim of how often the well comes on a floor or what it does to win rates (one estimate: it costs you about what a Big Bounce does).
