## Birdie's train: less often, sometimes an empty line, never a piece that can't leave the line

**Lane: boss** (targeted + the boss kit + a quick fresh review). Branch `claude/birdie-train-softer`, from main at `fff3422f`.
CI runs every e2e spec anyway: `BOSS_POWERS` and `POWER_TEST_SWITCHES` trace to the app's hub.

Eric, Dec 13: "I think Birdie does his normal move too much, and it's like actually it's like a bit too strong. I think what it should
do is also target rows where you don't even have any pieces sometimes. ... one time it targeted my queen, and if I moved my queen, it put
me in check. So I literally had to sacrifice my queen."

### What changed

- **Less often:** `BOSS_POWERS.birdie.trainEvery` 5 → 7. Armored Birdie keeps `armoredTrainEvery` 3, because the sim gave no reason
  to move it (below).
- **Sometimes an empty line:** about 1 warning in 3 (`emptyLineChance` 1/3, the seed's roll for the turn: `emptyRoll`) goes on a rank
  or file with none of your pieces. His own pieces may stand there and step aside, as ever. If no line is empty, he picks a line with
  your piece. It's warned and ridden the same way, with the same crossing and the same hold. It hits nothing, even a piece of yours
  you moved onto it, because the train only ever hits the warned piece.
  - It has no sign.
  - The dock says one of his `BIRDIE_CLEAR_LINES` ("Clear track!", "All clear! Coo!", "Just passing!"). The seed's `pick` keeps it the
    same through your turn and as it's warned.
  - The ride says "Nothing hit!".
  - It isn't a power turn, and the judge is unchanged (`trainSquare` is null).
  - His power tip ("See the yellow sign? Move that piece.") never comes on it.
- **A real escape only:** a piece is a target only if it has an allowed move that takes it off the line. A move along the line still
  saves it, but the whole line is lit.
- **Eric's queen:** a pinned queen couldn't have been it. `smashLegalNow` already refuses your king's last shield, and so no piece but
  your king can be warned while you're in check. What the rules did allow, and a unit test now reproduces, is a queen hemmed in so its
  only moves ran up its own lit file. The escape isn't checked for hanging the piece, as the brief chose; the sim note below says why
  that may come back.
- **New test switch:** `?power=emptyline` warns an empty line every turn from your second. `?power=train` now always warns your piece.

Player-visible changes:
- His train comes every 7th turn instead of every 5th.
- A third of his warnings light a line with none of your pieces. They have no sign, his own words show in the dock, and the train rides
  past hitting nothing.
- A pawn that can only push up its own file is no longer warned on that file.

Docs: `docs/decisions/2026-12-14-birdie-train-softer.md`, `docs/areas/bosses.md` (Birdie's row and the powerTurn row),
`reports/birdie-sim.md` (run D), and the internal handbook's text (`faq-content.ts`). Birdie is admins-first, so
`docs/internal/handbook.md` doesn't change yet. The players' Handbook doesn't mention him.

### Sim (one run, run A's command and seeds, 32 battles: `reports/birdie-sim.md`, "Run D")

The crowd's score stays at its floor (0.02: these bots lose to him either way). His train takes far less:

- Smashes per 10 crowd moves: 1.39 → 0.44.
- Train wins: 15 → 10.
- Median battle length: 19.5 → 28.5 crowd moves.
- His fall: 16 battles (was 4). After it, the every-3rd-turn train smashes about as much as before his fall (0.50 per 10 crowd moves,
  0.42 before), so armored stays 3.
- **Flag:** queens are warned more often per move (13 per 1,000 crowd moves, was 9; 5 smashed in 32 battles, was 2). With file-bound
  pawns out, his pick lands on bigger pieces more often. Every warned queen had a legal move off the line. If Eric still meets a queen
  with no good escape, the follow-up is a safe square for the escape: an off-line move to a square none of his pieces attack.

### Checks

- `npm run typecheck`: passes.
- Unit: `chess/test/birdie.test.ts` 34/34, `app/test/birdie.test.ts` 15/15, `power-tips`, `birdie-sounds`, `boss-lines-count`, `banners`,
  `refused` all pass. `server/test/birdie-lobby.test.ts` and `chess/test/boss-kit.test.ts` pass (59). The core, chess, app and server
  unit suites all pass: 8,930 passed, 2 skipped, in 534 files.
- E2E, locally on phone: "Birdie's fall" passes (1.0 min) and the new "Birdie's empty line" passes (22 s).
- Key sizes: a sheet of the empty-line warning at all 8 key sizes, light, checked by eye: `notes/sheets/birdie-emptyline-light.png` on
  `claude/director-notes`. Every cell shows the crossing on an empty rank, no sign, and the dock's line whole.
- **Merging:** the open `claude/stranger-soul-blade` conflicts with this branch in two places, both easy: each appends a test switch to
  `POWER_TEST_SWITCHES` (keep both, `emptyline` and `soulblade`), and each edits `docs/areas/bosses.md`.

### Changed checks (old → new)

- `chess/test/birdie.test.ts`:
  - "takes only a line with exactly one of your pieces": the a2 pawn now has his b3 pawn to take, so it can leave its file. A pawn that
    can only push up its file is no longer warned on it, and a new assert checks that h2 isn't.
  - "the seed picks among them": a new position with four lines. The old one's a- and h-pawns no longer count.
  - "the test switch warns every turn from the second" became "...warns your piece every turn from the second that has a line for it".
    Old: a warning at turn 3. New: on turns 2 to 12, a warning exactly when a line fits, never an empty one, at least 2.
  - The battle tests use `pieceBattle(seed)`: the seed, or the next one whose first warning is on your piece. Today that's the same
    seeds.
  - New: the hemmed, pinned and in-check queens; the allowed moves deciding; empty lines and the roll; an empty ride in a battle; an empty
    ride counting for the cadence; the numbers.
- `app/test/birdie.test.ts`: new checks for the board during an empty ride, the empty line's dock words and no tip. No old check changed.
- `e2e/birdie.spec.ts`:
  - "Birdie's fall": test timeout 180 → 220 s and loop deadline 120 → 160 s, since his next warning after the fall now comes at turn 9
    or later instead of 7.
  - "the dock names your piece" became "the dock says it": your piece named, or the empty line's words.
  - New test: "Birdie's empty line".
- **Guard tests:** none touched. The new `BIRDIE_CLEAR_LINES` (3 lines) are counted in `app/test/birdie.test.ts`. Adding them to
  `boss-lines-count.test.ts` is a guard edit, which needs the director and Eric.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtxdNeYbjSAa5ifjod
