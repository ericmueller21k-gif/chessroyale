# The two-board match

You play several opponents at once, each on its own board (two for now). The token maze's pair, Cocoa and Nutmeg, is fought with it
([dungeon-tokens.md](dungeon-tokens.md), "The pair"), and later other dungeons' may be. It's a kit that anything starts with one call, not part of the dungeon. Eric's design: `docs/briefs/holiday-dungeon.md`
section 4 (PR #1494); the calls made building it: [2026-12-17-two-boards.md](../decisions/2026-12-17-two-boards.md).

## How it works today

- **Starting one.** `startTwoBoardMatch({ opponents, clock?, onResult?, onLeave?, again?, backText?, matchChallenges?, onChallenges? })` (`packages/app/src/two-boards.ts`). `opponents`
  is `[{ bossId, maia, powers?, name? }, …]`, top board first (`name`: the name its board, the dock's line and the result show, else the
  boss's; `nameOf`); two is the only count the layout holds (`TWO_BOARDS.boards`; the coordinator
  throws on another). The app (`App.tsx`, `startTwoBoards`, registered with `onTwoBoards`) takes the screen at once; `onResult` gets
  `{ won, end: "won" | "lost" | "draw" | "time" | "left", board, boards }` when it's over, `onLeave` runs when the player leaves its
  result (default: home).
- **Each board** is a Boss alone battle of its own (`SoloMatch`), with its boss at its Maia rating (`bossAloneMaia`). Its own move
  clock and bank are a day long, so the match's clock decides. Its powers are off unless `powers: true`: off, the ultimate never
  comes (`bossNoUltTest`), and a boss without rules of its own (a dungeon's minion) has no powers at all. A roster boss's passive stays
  on (the runner has no switch for it; the minions' path, Duet's PR 3, is the powerless one).
- **The coordinator** (`TwoBoardMatch`) owns the boards and adds what they share:
  - **Your one clock** (`TWO_BOARDS.clock`, 10 minutes plus 10 seconds a move). It runs whenever at least one board waits for your
    move, at normal speed even when both wait. Each move you're given adds the increment once, as it begins (as Boss Battle's clock
    does), but not each board's first move, so the match starts at the bank it shows. It stands still before a turn's clock starts,
    while the God King strikes on a board and during Dash's stall beat there. Out of time loses the match, and a move that comes
    after the clock ran out (a woken phone, its timer late) loses on time too; a board takes no move once the clock reads 0.
  - **The God King's charges** are one pool: a charge spent on one board is gone from every board (each board's runner is set to
    the pool's count). A Last Stand on one board sets that board's charges to 0, so it empties the pool for both: he has fallen.
  - **His board pick.** Tap him and pick a command as usual; the boards he can act on now glow (`.tb-glow`) and the dock asks for
    one. A tap on a glowing board sends him there (`pickBoard`); a tap anywhere else drops the pick with the charge kept
    (`cancelPick`). The pick ends by itself once no board can take him. A board glows only where his command would be taken
    (`canTakeKing`, which asks the board's own test, `SoloMatch.kingCan`: a charge, not called there, his help not blocked, not during
    Dash's fake move; a strike also needs that boss not struck already and no strike called there this turn). His menu's Strike row
    is greyed ("Already struck.") only when no board can take a strike.
  - **The result.** Win every board to win. The match ends the moment one board is lost or drawn (a draw is a loss:
    `TWO_BOARDS.drawLoses`) or your clock runs out; every board stops then. A won board stays on screen, dimmed and marked, while you
    finish the other. Try again (`again`) restarts every board with a full clock and charges; with the option `again: false` the result
    has no Try again, and its one button is Back, worded by `backText` (the maze's pair: "Back to the dungeon"). Leave (two taps in the top line) is a
    loss. On a computer, the side menu leaves too (`twoBoardsNav` in `App.tsx`): mid-match its confirm says "It counts as a loss.",
    then `leave()` (onResult gets `end: "left"`) and the page asked for, which takes the place of `onLeave`.
  - **Match challenges** (as `startSolo`'s; `match-challenges.md`): one tracker a round (`challenges`), counted over both boards, ended by
    the match (`onChallenges` once, before `onResult`). Its tab sits in the top line left of Leave (fixed at 136 px so neither moves).
    Switch: `&challenges=` on the test address. Tests: the unit test's and spec's "match challenges".
  - **One Maia worker** answers every board in turn (its requests queue in `HumanUciEngine`), never two at once, for a phone's
    memory: `sharedMaia` in `maia-gate.ts` (started by `solo.ts`'s `sharedMaia()`), taken by each board with `SoloMatch.shareMaia`.
    A load's second try (short of memory) gets a fresh worker, shared again. A board done with it releases it, and the worker closes
    once no board uses it. When this device's Stockfish doesn't start again beside it (`pauseEngines`' revive), a board drops it: it
    closes for every board, and both bosses play Stockfish. The match closes it as it ends.
- **The top board only:** the dock's admin buttons (Engine move, Win) and your pawn's hop read the top board's game (the dock's proxy).
- **The screen** (`screens/TwoBoards.tsx`, `two-boards.css`): the top line (title, Leave), the boards, and the boss battle's dock under
  them (`BossDock`: your pawn, your clock, the God King and his menu). There's no boss bar. The boards take all the room between the top
  line and the dock, sized from it (`useBoardSize`), so nothing scrolls, in whichever layout gives the bigger squares (Eric, Dec 18:
  "vertical on phones and horizontal on wider"): **stacked**, each boss's portrait, name and state at its board's left, or **side by
  side** (`.tb-side`), each board's portrait, name and state in a row above it. The screen takes the window's whole width (`--win-w`
  beside a computer's side menu), not the usual 1100 px column. Squares at the key sizes: stacked 28 px (360 x 640), 37 (390 x 844),
  42 (430 x 932), 52 (768 x 1024); side by side 43 (900 x 700), 67 (1366 x 768, and the tablet across, laid out as the laptop), 92
  (1920 x 1080). A phone's dock is the strip, with no move list in it. From 900 px wide, your pawn and the God King stand right of the
  last board's bottom corner, in room kept for them (`--tb-aside`, 170 px).
- **Words** players read: `two-boards-lines.ts` (the boards are named "top" and "bottom" stacked, "left" and "right" side by side).
- **Not kept on the device.** A reload starts the match again; nothing is saved, paid or sent to the server here (the caller decides).
- **Not drawn yet:** a boss's power moments (banners, cinematics) and the Last Stand's dive. A power still acts by its rules, and a Last
  Stand shows as "The God King took your move back." on its board. Minions have no powers, so the dungeon needs neither.

## Settings

`TWO_BOARDS` in `packages/core/src/settings.ts`: `clock` (bank and increment), `drawLoses`, `glowMs`, `boards`, `testMaia`.

## Test address and switches

`/?twoboards=1` (with `?debug`, `window.twoBoards` is the match, each board's game at `twoBoards.boards[i].view`): Ginger and Grex at
`TWO_BOARDS.testMaia`, powers off. `tb1`, `tb2` pick each board's boss (an id); `tbmaia` their rating; `tbpowers=1` their powers;
`tbclock` your bank in seconds, `tbinc` its increment. The usual switches work too (`brain=stockfish`, `debug`).

## Tests

- `packages/app/test/two-boards.test.ts`: the coordinator with stand-in boards (the clock running, standing still and at normal speed
  with both waiting; no increment on the first moves; the increment once a move; the strike's and Dash's stall's pauses; running out,
  and a late move losing on time; the board pick, its cancel, the pool and a strike only where it would be taken; win, loss, draw,
  leave and Try again).
- `packages/app/test/maia-gate.test.ts`, "a two-board match's one Maia": a memory failure's second try on one fresh worker for both
  boards, the worker closing once no board uses it, and a drop closing it for every board.
- `e2e/two-boards.spec.ts`: a match won (a move by taps, the God King's pick and its cancel, a won board waiting), a lost board with
  Try again, a computer's side menu leaving after its confirm, the layout (stacked at 390 x 844, side by side at 1440 x 900), the clock
  running out, nothing scrolling. Its paths are in `e2e/areas.json`.
- `e2e/perf.spec.ts`, "the two-board match on a slow phone": both boards waiting, a move and its answer, the pick's glow.

## Lessons

- The account's config must have loaded before any test switch reads true (`testParams()`): a switch read at mount is off. The test
  address starts once `config` is known.
- A board's own clock needs its bank too: `allowedMs` is the smaller of the move clock and the bank, so a 0 bank timed every move out at
  once.
