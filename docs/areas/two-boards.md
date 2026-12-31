# The two-board match

You play several opponents at once, each on its own board (two for now). The token maze's pair, Cocoa and Nutmeg, is fought with it
([dungeon-tokens.md](dungeon-tokens.md), "The pair"), and later other dungeons' may be. It's a kit that anything starts with one call, not part of the dungeon. Eric's design: `docs/briefs/holiday-dungeon.md`
section 4 (PR #1494); the calls made building it: [2026-12-17-two-boards.md](../decisions/2026-12-17-two-boards.md).

## How it works today

- **Starting one.** `startTwoBoardMatch({ opponents, clock?, onResult?, onLeave?, again?, backText?, matchChallenges?, onChallenges?, keep?, fight? })` (`packages/app/src/two-boards-start.ts`; the match itself is `two-boards.ts`, loaded with the match's screens). `opponents`
  is `[{ bossId, maia, powers?, name? }, …]`, top board first (`name`: the name the result shows, else the boss's; `nameOf`); two is the only count the layout holds (`TWO_BOARDS.boards`; the coordinator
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
  - **His board pick.** Tap him and pick a command as usual; the boards he can act on now glow (`.tb-glow`) and each one's row asks for a
    tap. A tap on a glowing board sends him there (`pickBoard`); a tap anywhere else drops the pick with the charge kept (`cancelPick`).
    The pick ends by itself once no board can take him. A board glows only where his command would be taken (`canTakeKing`, which asks
    the board's own test, `SoloMatch.kingCan`).
  - **The result.** Win every board to win. The match ends the moment one board is lost or drawn (a draw is a loss:
    `TWO_BOARDS.drawLoses`) or your clock runs out. The board that ended it plays its last moment out (`over`), then the fight's own
    result page shows, with both minions and the match's line. A won board stays as its last move left it, dimmed, while you finish the
    other. Resigning is the gear's Resign with its confirm (or a computer's side menu with the same confirm): a loss, `end: "left"`. With
    `again: false` the page has no Play again, and its button is worded by `backText`. A board has no way out of its own (its `exit` is null).
  - **Kept on the device** (`keep`, a name for the fight; `two-boards-kept.ts`): each board's game, your clock, the charges and the won
    boards, written before each update shows, as a boss battle's (`solo-kept.ts`). A won board is kept as it ended (`soloBoard`, Dec 23), so a
    reload shows it at once and never scores its last move again. The same fight started again goes on from there. The
    maze passes its account, run and minion, and the match runs at the maze's address, so a reload or a deploy comes back through the maze
    into the same match. Its result is kept for the maze from the moment it ends. While the page is hidden your clock stands still.
  - **Match challenges** (as `startSolo`'s; `match-challenges.md`): one tracker a round (`challenges`), counted over both boards, ended by
    the match (`onChallenges` once, before `onResult`). Its tab sits in the top line left of the gear.
    Switch: `&challenges=` on the test address. Tests: the unit test's and spec's "match challenges".
  - **One Maia worker** answers every board in turn (its requests queue in `HumanUciEngine`), never two at once, for a phone's
    memory: `sharedMaia` in `maia-gate.ts` (started by `solo.ts`'s `sharedMaia()`), taken by each board with `SoloMatch.shareMaia`.
    A load's second try (short of memory) gets a fresh worker, shared again. A board done with it releases it, and the worker closes
    once no board uses it. When this device's Stockfish doesn't start again beside it (`pauseEngines`' revive), a board drops it: it
    closes for every board, and both bosses play Stockfish. The match closes it as it ends.
- **The admins' testing buttons** are a normal fight's, in the top line: by the gear, and on a phone at its left end, where
  the God King's words can't cover them. Engine move plays on a board that waits
  for you, the first one first. The trophy (`winAll`) wins the match with your next move on either board.
- **The screen** (`screens/TwoBoards.tsx`, `two-boards.css`) is a normal minion's fight with a second board (Eric, Dec 22: "The only
  difference should be 2 boards than our normal goddamn code"). Each board is drawn by the fight's own screens (`App.tsx` `renderPhase`:
  Play, the reveal, Boss) inside a **pane** (`pane.ts`), which tells them what the match draws once: the clock, the gear, the challenges,
  your pawn and the God King. So a change to the fight's screens reaches both. The bar, the minion's figure and speech, the row with its
  arrows, premoves, board colors and hints are the fight's. The clock's "+10" shows beside its number (no room over it).
- **Sizes** (`characters/two-boards-size.ts`): the side menu shows icons or labels where a fight of one board does. The figures come first, each as big as a fight of one board draws it in the same window, and
  the boards take the room left. Side by side on a computer, your pawn and the God King on one line under the right board and both move
  lists under the left, each named for its minion; stacked on a phone, each minion's bar a column at its board's left. Left out on a phone: the move list (the arrows
  step through the moves). Under each board, a line for the pieces
  taken (Dec 30, `cap`), 7 px round it as round every board. Board sides: 240 px (360 x 640), 280 (390 x 844), 320 (430 x 932), 400 (768 x 1024), 344 (900 x 700),
  408 (1366 x 768), 672 (1920 x 1080).
- **Speech bubbles.** A minion's keeps one place and covers no words: over its head inside its column on a computer (`--tb-head`), beside its
  head over its board on a phone (its line as it attacks the God King below the top three rows: at the board's top, `attack-low`, clear of the two of them); the God King's (`--tb-say`) stays left of your pawn, or over his head on a phone
  with room under the boards (`over`), so no champion's reach moves it over a button, a board or your pawn;
  a tip too tall for it there is in the subtitles' plain font, 11 px (`speech.tsx`; the pixel font is never under 8 px). A computer draws each board's line in front of the God King's raised sword.
- **Words** players read: `two-boards-lines.ts`.
- **On the server it's one solo boss battle** (Dec 22, Eric: "same xp"; `two-boards-xp.ts`, `notePair`), sent as a minion's fight is (`xp.ts`, App.tsx
  `soloResult`; [accounts.md](accounts.md)): one start, the 10-move mark, one result, so its XP, coins, limits, quests and stats are one fight's. Its record is one
  board's, never both added up: the board you've made the most moves on (of the won ones, for a win; else of the ones you haven't won, once it has the daily reward's 15 moves), its moves, accuracy, boss and game. The mark comes at one board's 10th move.
- **Kept with that game's id** (`KeptPair.server`): a reload goes on with it, never a new start; ended there meanwhile, or 24 hours old (`readKeptPair`, the one place that decides), the match starts again. Left before the first move (`begun`): no result, nothing kept, a loss in the maze, as in a fight of one board. The gear's and side menu's question is worked out as it's shown (App.tsx `twoBoardsExit`), so it turns to Resign with the first move, as every game's does ([hub.md](hub.md), "On a game's screen"). Another solo game's start asks
  "Forfeit your game in progress?" first (`account.ts` `keptAny`), and its Forfeit is one loss, a life in the maze too. The test address pays nothing ("No XP: test game.").
  It sends no boss token calls (`/api/boss/solo/*`): solo pays 0 tokens a day (`SOLO_PAY.tokensPerDay`); raise that and the pair needs them. Solo resting (`PAUSE_SOLO`): called off as a normal minion's is ([dungeon-tokens.md](dungeon-tokens.md)). Not as a fight of one board: two tabs on one kept match both play on, and the first result counts.
- **The God King's Last Stand** plays on its own board, as in a fight of one board, and he's down for the match. Its line under the
  board is whole in the box's own room, by the one rule for every line there: fewer words, then smaller letters (`DockWords.tsx`).
- **His menu** opens over the boards, on a computer the size a fight of one board has it in the same window (`BossDock.tsx` `fitCommandMenu`).
- **Not checked yet:** a roster boss's power banners and cinematics on two boards (`tbpowers=1`). Minions have no powers.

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
- `packages/app/test/two-boards-xp.test.ts`: one start and one result however it ends, the board it reports, the mark, a kept match's game (reloads, a day old), left before the first move.
  `two-boards-pay.test.ts`: a win by mate on both boards, through the server's own replay.
- `packages/app/test/maia-gate.test.ts`, "a two-board match's one Maia": a memory failure's second try on one fresh worker for both
  boards, the worker closing once no board uses it, and a drop closing it for every board.
- `e2e/two-boards.spec.ts`: the pay beside a normal minion's, once; a match won (a move by taps, the pick and its cancel, a won board waiting and nothing moving), the admins'
  trophy, a lost board with Play again, a
  computer's side menu leaving after its confirm, the layout, the clock running out, nothing scrolling; and in the maze: a hidden tab, a
  reload mid-match, after one board is won and on the result, and **your pawn, the God King, his menu and the side menu against a real minion's fight
  at every key size** and 1536 x 730, the Last Stand's lines whole (a normal fight's on phones too), a minion's line clear of an attack on the fifth rank, and there the longest line in each minion's bubble and the God King's (each champion's lines too). Its paths are in `e2e/areas.json`.
- `e2e/perf.spec.ts`, "the two-board match on a slow phone": both boards waiting, a move and its answer, the pick's glow.

## Lessons

- The account's config must have loaded before any test switch reads true (`testParams()`): a switch read at mount is off. The test
  address starts once `config` is known.
- A board's own clock needs its bank too: `allowedMs` is the smaller of the move clock and the bank, so a 0 bank timed every move out at
  once.
