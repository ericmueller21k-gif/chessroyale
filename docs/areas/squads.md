# Squads

Lane: the director (a new mode; the match screens are the director's). Status: **playable**. The rules and a bot
simulation (phase 1), then clocks in place of the pace and the move cap, now one team clock per squad for the whole
tournament (Eric, Oct 10). **The server** (phase 2: the lobby, parties, the queue, bots, the bracket, the test controls,
the protocol; see "The server" below). **The screens** (phase 3: the menu slot, parties, the waiting room, the votes,
the standings and team clocks, Relay, Pairs, the final's staging, spectating, the results, the test controls on
screen, the app's side of bot work, the sounds; see "The screens" below). **Squads v2** (Eric, Oct 12; DECISIONS.md,
"Squads v2"): same-move tokens in Pairs (refunded by the judge on players' devices), move blocks (since Oct 19 Mercenary's, bought in the shop), and
the final a majority vote of the whole squad; the old Pick and Block is gone. **Modes** (Eric, Oct 12; DECISIONS.md,
"Squads modes: Classic and Mercenary"): the first vote picks **Classic** (just chess: same-move tokens, no blocks, no
coins) or **Mercenary** (coins, a team shop between rounds, items for the next match, blocks among them), and shows a third
mode as "Coming soon". Mercenary was called Pillage in the first notes; it's `mercenary` everywhere. **Time controls**
(Eric, Oct 13; DECISIONS.md, "Squads: three chess time controls"): the Clock vote picks **Bullet 1+1**, **Blitz 3+2** or
**Rapid 5+2** (5+3 until Eric's Oct 14 "It shouldn't be 55 minutes"; DECISIONS.md, "Squads: Rapid 5+2") (left to right,
Bullet on the left and the longest on the right since Eric's Oct 16; nobody voting: Blitz), each a team bank with a chess increment that banks and its own cap on a
move.

## How it works today
- **The end page's rewards since Dec 13** ([2026-12-13-end-b-everywhere.md](../decisions/2026-12-13-end-b-everywhere.md)): mockup B, as the 1 v 1's: one spot for RP then XP, and under your squad the plate, your Squads rank's emblem and bar over the level's row in a real lobby when you're signed in (a rank still waiting on the other squads shows still, and never counts late). A test lobby: the level's row alone. The old XP box is gone; the text below tells the earlier design.
- **The end screen** (Nov 20; [2026-11-20-end-screen.md](../decisions/2026-11-20-end-screen.md); replaces the XP box of Nov 9): the knocked-out card and the results (`screens/Squads.tsx`, `SquadsXp`; a test lobby: "No XP: test game.") shows `EndRewards` (`components/EndScreen.tsx`): XP EARNED
  counting from 0 (`END_SCREEN` in settings.ts), lobbing into the XP bar (`XP.perLevel` a bar), which fills from your old XP to the new
  (a level: it flashes, "Level 3!", on from 0), then the quests the game moved sliding to their counts; what made it under the number
  ("Win +50": never the minutes) or why there was none in its place. Every box at its size from the first frame; a tap anywhere but a
  button skips to the end; reduced motion: the end at once. The reward card after it (Nov 22, [2026-11-22-inventory-layer.md](../decisions/2026-11-22-inventory-layer.md)) shows only crates and keys (`RewardBox endScreen`): centered, in the crate screens' blue window, OK and Go to inventory (your inventory as a layer over the end screen, `InventoryLayer`). The results' middle: your squad (its tag and members); the headline "Victory!" (champions) or your place. The card's run plays once: the results show its end. Its rules and storage: [accounts.md](accounts.md), "XP and levels".

- **The board on a computer** (Oct 29; docs/decisions/2026-10-29-desktop-board-size.md, [board.md](board.md)): the window's height
  less 230 px (the tiny boards over it, the clocks' line under it; a relay 250), never wider than its column. Since Nov 26, the 50 v 50's
  frame (below, "On a computer"): the window's height less 92, as wide as the standings, the column's least (280) and the gaps leave: 634
  at 1536 × 730 (125%), 864 at 1920 × 960, 984 at 1920 × 1080. Since Dec 18 the standings' column only where that board is the height's
  (`SQ_SIDE`: a mouse, the width at least the height plus 684 px); narrower, from 1100 px, the frame without it, the board the height's
  less 92 where the width allows: 608 at 1100 × 700, 704 at 1280 × 800, 672 at 1366 × 768, 808 at 1440 × 900. The board never steps down as
  a window widens. docs/decisions/2026-12-18-squads-frame-narrow.md (it replaces 2026-12-17-squads-frame-start.md's start).
- **Its kill switch** (`PAUSE_SQUADS`, [ops.md](ops.md) "Kill switches"): no new queue or party (503 with "Squads is
  resting for a bit. Back soon."); a party already in line waits with that line and goes in once it's back; lobbies
  already running finish; admins' test lobbies stay open.
- **Pure rules in `packages/chess/src/squads/`**, imported as `@chessroyale/chess/squads`. They live in the chess
  package because they need chess.js (legal moves, mate in one) and the opening library; `core` stays chess-free.
  **No engine in the rules but one**: a same-move token's refund weighs the judge's top moves, given to the rules as
  data (`judgeTokenUse`); every game is played to the end, and nobody loses on time; only the silent safety cap and
  the test-only "Next round" fall back on material. "Better pick" exists only in the sim.
- **Lobby** (`lobby.ts`): `formSquads` packs parties (1-4) into 8 squads of 4, largest first, each into the squad with
  the fewest free seats it fits (people end up with people); parties that don't fit wait; bots fill every empty seat;
  seats are shuffled. `drawBracket` (seeded, unranked), `reportWinner`, `placements` (1, 2, 3 = 3rd-4th, 5 = 5th-8th).
  `noteActions` logs every miss; `noShowsBeforeBot` (3) in a row hands the seat to a bot (`replacedByBot`).
- **Seeded randomness**: `squadsRng(seed, ...names)` gives each decision its own stream (match, turn, half, board,
  what's drawn), so the server can replay any decision from the lobby's seed, and adding a draw never moves others.
- **Opening starts** (`squadsOpenings`, `drawOpenings` in match.ts): a board starts `openingMoves` (4) moves per side
  into a library line, balanced (`openingBalance`) and never with the side to move in check (Eric, Nov 25: the
  Steinitz Gambit's forced Ke2 dropped; docs/decisions/2026-11-25-squads-no-check-starts.md). Since Nov 26 the check
  filter is `usableAt` itself (openings.ts), so every mode's draw skips such starts; `data/openings.json` is unchanged. Test: squads-match.test.ts, "no opening start leaves the side to move in check".
- **Votes** (`votes.ts`): Mode, Start and Clock as `PregameVote`s, run by Crowd's machinery (`castPregameVote`,
  `botVotes`, `closePregameVote`); `rulesFromVotes` gives `SquadsRules`. Nobody voting: Classic, the normal start, the
  Blitz clock, each named by its option's id (`optionIndex`, `clockDefault: "blitz"`), never by its place. Every vote's
  options keep one order, left to right, every game (Eric, Oct 13): Mode is Classic, Mercenary, Coming soon; Start is
  Normal, One opening, Random openings; Clock is Bullet, Blitz, Rapid. The first pawn vote a player meets on a device
  shows the shared first-time hint (crowd.md, "The first-time hint") (Eric, Oct 16: "the left should always be bullet";
  Rapid, Blitz, Bullet from Oct 13). The app finds the vote it shows by its id. The
  Mode vote's third option is `disabled` ("Coming soon": shown, never votable: `votable`). Bots vote
  on the mode by a lean drawn per lobby (`botModeVotes`, `modeVote.classicLean`: most lobbies' bots lean Classic). A test
  lobby's bots sit the Mode vote out (its opener decides), and its link's `mode=` skips it (`heldVotes`).
- **The team clock** (Eric, Oct 10): one bank per squad for the whole tournament (`Squad.bankMs`), carried from
  match to match (`startTeamClocks`, then `planMatch` brings it in, `settleTeamClocks` takes it out), with a top-up
  when a squad starts a new round. The Clock option (Eric, Oct 13: three chess time controls) sets the starting bank,
  the top-up, the free seconds a move (a delay), the increment and the cap on a move; each match carries its own
  (`delayMs`, `incrementMs`, `capMs`), so a match never changes clock under its players.
  - **The line under the board** (Dec 4): a three-column grid; each squad sits outward of the free-seconds pill, which keeps one fixed
    box, and each clock's drain arrow keeps its box (▼, ▼▼ or none). Mercenary's Time chip keeps its box on your side. Names and clocks never move.
    On phones (up to 440 px) each squad is its color dot there (the name is in the score line above), so the line fits with "9:59 ▼▼"
    on both sides; it's checked whole at 320 px (`e2e/squads-clocks.spec.ts`).
  - **The options** (`SQUADS.clocks`), on the cards in chess form (`clockLabel`: "Bullet 1+1"; `teamClockLine`;
    `teamClockDetail` for the result's banner; `matchClockLine` on each match's opening card):

    | Option | Bank | Increment | Free seconds | Cap on a move | Top-up a round |
    | --- | --- | --- | --- | --- | --- |
    | Bullet 1+1 | 1:00 | +1 s | 2 s | 10 s | +15 s |
    | Blitz 3+2 (nobody votes) | 3:00 | +2 s | 2 s | 15 s | +30 s |
    | Rapid 5+2 (5+3 until Oct 14) | 5:00 | +2 s | 2 s | 20 s | +1:00 |
  - **Old ids** (`clockById`): fast → bullet, normal → blitz, long → rapid; one we don't know gets Blitz, never an
    error. A vote's result is the option's place (0 Bullet, 1 Blitz, 2 Rapid since Oct 16; 0 Rapid from Oct 13; before, 0 was Bullet). A clock stored before the time controls (`upgradeClock`, `upgradeRules`; a match: `upgradeMatch`) keeps its
    own numbers and the one ceiling every option had then (`legacyCapSeconds`, 20 s): a lobby in play across that
    deploy finishes on the clock it voted.
  - **Draining.** Each of a squad's moves being thought about drains its bank past the free seconds: a Relay mover,
    a pair (the slower picker), the final's voting squad (its slowest picker). Placing a block is thinking time too: a
    move's time runs to the block if that came later. Two of a squad's moves being thought about at once (Relay's two
    movers each half) drain it twice as fast (`bankRunsOut`).
  - **The cap on a move** (the option's `capSeconds`, the match's `capMs`) bounds every move while the bank lasts. A
    mover or picker who hasn't chosen by then misses (the timeout move, below), the bank draining meanwhile.
  - **A missed move, pick or vote** plays the timeout move (`TIMEOUT_MOVE`, `timeoutMove`; Eric, Dec 2, the same in every mode:
    "a move that ... doesn't lose you the game, but it shouldn't be like a top engine move"; a random legal move until then). A half has
    no engine, so it takes back a piece the other side's last move just took (a capture on that square netting a pawn or more by the
    exchange check), else plays one at random of the moves that leave nothing to be taken and allow no mate in one (`timeoutAllowed`,
    seeded as before; the board's `moves` give the last square, none right after an opening; docs/decisions/2026-12-02-timeout-move.md,
    2026-12-03-timeout-move-floor.md).
  - **The timeout limit** (Eric, Dec 3; `TIMEOUT_MOVE.safeAllowed` 2; docs/decisions/2026-12-03-timeout-limit.md): a player's first 2
    misses in a match get the timeout move, every one after a legal move at random (`SquadsMatch.misses`, counted in `take`; Relay's
    event `anyMove`, Pairs' `anyMove` per slot); the final's vote nobody picked counts per squad (`voteTimeouts`; "Nobody picked: a
    random move" from the 3rd). No removal: the no-show rule (`noShowsBeforeBot`) already hands a seat to a bot, and the result is the
    squad's.
  - **Move replay's free time** (Eric, Nov 5; docs/decisions/2026-11-05-move-replay.md): coming back to a board
    (Relay's rotation, Pairs' slots; your board last turn was another), a move's free seconds grow by
    `replaySecondsPerMove` (0.5 s) for each move played there since you last played it (`movesSinceLastPlayed` in
    schedule.ts; Relay once round: 7 moves, +3.5 s; Pairs after a turn away: 3, +1.5 s; a board never played: every
    move on it), whether the replay is shown or not. Each duty carries it (`Duty.freeMs`, `Duty.replay`; a pair: the
    larger of the two), and the drain, the chips' windows and sudden death's deadline use it. Each match carries its
    own `replayMsPerMove` (0 for one stored before it). Bots think as before.
  - **The increment** banks, as on a chess clock: each move made in time earns it, credited after the half (`earned`;
    a missed move earns none, `incrementOnMiss`). A move quicker than the free seconds and the increment together
    adds to the bank (not capped at its start); a slower one costs only what's past them. So a squad's bank settles
    where its drain and its increments meet (in the sim about 20 s on Bullet, 35 on Blitz, 40 on Rapid), and the
    increment, more than the bank, sets an option's pace.
  - **Sudden death.** If the bank runs out during a half, the squad's moves still being thought about are cut off
    (random moves), each no sooner than its own free time ends (`moveCutoffs`; Dec 6, the audit's item 17: a teammate's
    move could drain the bank inside a longer free time, and that move was cut there). At zero, each move must be made within the free seconds, or it's missed. There are no flag
    falls. Each move made in time earns the increment, which lifts the squad out again: near zero a squad lives on
    it (each move the free seconds and the increment). The "sudden_death" event comes only when a bank is still
    empty once the half's increments are in.
  - **What every player sees:** each squad's bank and whether it's in sudden death (`teamClocks` for the lobby,
    `matchClocks` live in a match, and the half's `bank` and `sudden_death` events).
  - **Records:** `resolveHalf` returns `timeouts` among the missed (out of time, not absent). The sim leaves them out
    of the no-show streak, so a slow move in sudden death doesn't hand a seat to a bot.
- **A match** (`match.ts`) is played in turns of two halves (White's moves, then Black's). The server's loop:
  `halfDuties` (who acts, with each duty's deadline: the ceiling, or the free seconds in sudden death; who scouts;
  forced moves; the mercy rule), `choose` / `lockIn` / `halfReady` while the clocks run, `visibleChoices` for what each
  viewer may see, then `resolveHalf` with each player's thinking time: it drains the banks, plays the half, and returns
  the events, who acted, who missed and who ran out of time. Then the safety cap, the result, the next half.
  - **Relay** (round 1, 3 boards since Nov 5; docs/decisions/2026-11-05-squads-three-boards.md): squads stay 4, so each
    squad has one more player than boards. **The ring** (`relayRing`, `relaySeat`, `relayBoardOf`, `relayMovesOf` in
    schedule.ts): a squad's moves are numbered in the order they're played (its White boards in the first half, its
    Black ones in the second, each half's in ring order, so the whole runs one board along: side 0 boards 3, 1, 2; side 1
    boards 2, 3, 1), and move k is seat k mod 4's. Seats 1-3 start on the boards, seat 4 waits and takes the first board
    to come free (a tie in a half: the ring's order); one seat a squad sits out each turn (4, 3, 2, 1, 4...); each of
    your moves is one board along from your last; every place is fixed for the match. Side 0 is White on boards 1 and 3,
    side 1 on board 2, so a squad moves on two boards in one half and one in the other (the drain counts who's thinking
    at once). Colors: every player plays each board once every three of their moves, so each has their squad's split
    (side 0: 2 White to 1 Black) and never 3 of a color running. A finished board: whoever's place in the ring it is
    scouts. Random openings: boards 1-2 share one (colors swapped), board 3 has its own. A match stored on 4 boards (a
    lobby in play across the deploy) finishes on 4: seat i on board (i + turn) mod 4, as before (`relaySeat` picks the
    rule by the match's board count).
  - **Pairs** (round 2, 2 boards): `pairSchedule`: partners 1+2, 1+3, 1+4 (and the other two), player 1's pair
    alternating slots; slot 0 plays board 1, slot 1 board 2. Each picks; a coin plays one. A missed pick is the timeout
    move, never the partner's. One move to play: it plays itself.
  - **Same-move tokens** (Pairs; `tokens.ts`): each squad has `tokens.perMatch` (5) a match. Both partners on the same
    move with a token left: it plays (no coin) and a token burns, logged in the match's `tokenLog`. At 0, picks must
    differ (`choose`: "no_tokens"). After the half the server asks the judge (`judgeTokenUse` over the bot engine's
    top moves for the position, from players' devices): the best move, and every other worse by `refundGap` (0.37 of
    expected score, about two pawns from level), refunds it (`settleTokenUse`); no judge, no refund. Every use, its
    verdict and its numbers (pawns' worth: the gap over `pawnWorth`) make the post-match breakdown (a better rival under 0.1: two decimals).
  - **The final** (one board): the whole squad to move votes (one duty, four players). Every pick made in time counts
    once; the most picked move plays; a tie for the most, a seeded coin between the tied moves; nobody picked, the
    timeout move (the "vote" event, `random: true`). Picks show live to their own squad only. No tokens.
  - **Move blocks** (Mercenary; `blocks.ts`; no block points to start, only the shop's, so none in round 1 and none in
    Classic: Eric, Oct 19, `docs/decisions/2026-10-19-squads-blocks-from-the-shop.md`): on its turn on a board, before its move there is settled, any of a
    squad's players with a duty there may block moves of the other squad (`placeBlock`): a piece to a square, by how
    the piece moves (a slider up to and onto the first piece in its way, a pawn's pushes and diagonals, castling while
    they have the right). Paid at once from the squad's block bank for the match (`blocks.bankPerMatch`, 0, plus its kit's; pawn 1,
    knight, bishop or rook 2, queen 3, castling 2, the king's ordinary moves never), as many a turn as the bank allows
    (`maxPerTurn` null). After the squad's move, each board's blocks are weighed together (`liftBlocks`): one whose
    move isn't possible any more is lifted; in check, all are; then, while they'd leave no move or only moves allowing
    mate in one, the most recent is lifted. Lifted blocks are refunded ("block" events say which and why). The rest are
    in effect on the other squad's next turn there (`m.blocks`: `choose` refuses them, "blocked"; misses, forced moves
    and bots never play them), then gone.
  - **The safety cap** (120 moves per side) is the only cap: material decides a board still going then.
  - **Clinch**: the match ends at once when the other squad can't catch up even winning every board left; each
    finished board shares out one point, so that is exactly more than half the points (Relay: 2 of 3, best 2 out of 3).
    **Ties** in rounds 1 and 2 (`tiebreak`; Nov 5, the director's call on Eric's "black gets an extra point for a draw
    or whatever", Eric's to change): the squad with more boards drawn as Black (`blackDraws`, as Armageddon gives a draw
    to Black; "black_draws"), then more team bank left ("time"), then a seeded coin ("coin"); no Armageddon. (In Pairs
    the first never decides: a level score there is a win each, or both drawn, one as Black each.) **A drawn final**: one
    Armageddon board, a vote too, on its own fixed clocks (`startArmageddon`: White 1:30, Black 1:00, +1 s, by
    team-clock rules with the lobby's free seconds; a draw is Black's), each squad keeping the block bank the final
    left it. The squad with more team bank left picks its color (`armageddonChooser`). `endByMaterial` is the
    test-only "Next round" (a level result goes to bank, then a coin).
- **Mercenary** (`mercenary.ts`; numbers `SQUADS.mercenary`; the calibration `reports/squads-mercenary.md`):
  - **The wallet.** One per squad for the tournament, shared by its players (`Wallet`: coins, `earned` by play and by
    round, catch-up, what it has `bought` this tournament, its `cart` for the next match). Coins left carry on.
  - **Earning** (Eric, Oct 13: shaped like CS's or Valorant's economy, a steady base with play on top). The match's
    rules emit "coins" events (a Mercenary match only): the base, `played`, to both squads as a match ends (most of the
    coins; a drawn final's Armageddon doesn't pay it again) and the match won; on top, a capture by the piece taken (en
    passant a pawn), a board won and more for a mate, a drawn board to each side. A board's coins are
    multiplied by `roundScale` (Relay ×4/3 on its 3 boards since Nov 5, a stored 4-board match ×1; Pairs ×2, the final
    ×4: fewer boards, more each), so every round pays a
    squad about the same (Eric, Oct 13: 500-800 a round on average). A **brilliant move**
    (`brilliantCandidate`, then `isBrilliant` over the judge's top moves): a quiet move (no capture, not out of check),
    from ply `brilliant.fromPly`, the best by `brilliant.gap` of expected score over every other move in a position
    still in the balance, found without a Stockfish token. It pays `brilliant.coins` (25) at most
    `brilliant.capPerMatch` (2) times per squad per match (`brilliantPay`; the lobby counts them in the match's
    `brilliantPaid`, Armageddon with its final); past that it's announced with no coins. **Catch-up** (`catchUpCoins`) as a match of round 2 or the
    final is set: the squad that has earned less by play gets a share of the gap (spending never counts).
  - **The shop.** Open from a squad's match's end until its next match's first half (the wait that's there anyway),
    for squads still in, never before round 1. `buyItem`/`unbuyItem`: each item's price rises by `priceStep` for every
    one bought before this tournament (`itemPrice`; the Time chip has its own list, `items.chip.prices`: 25, 25, 50,
    50, then 50); at most `items[x].cap` in one cart (the Time chip: held and in the cart, `capCount`). `takeCart` as
    the match starts: the cart becomes the match's kit (`applyKits`): block points into the block bank, Stockfish
    tokens and shields, and the squad's Time chips (all it holds, `kit.chip`, into the match's `chips`; the wallet's
    `chips` go back up as the match ends, `returnChips`). A drawn final's Armageddon carries the final's on. Four
    items. Taken out on Oct 13 (Eric): the Breather (double free seconds), and the time coin (+30 s on the bank), which
    became the Time chip; a match or wallet stored with one is read without it (`upgradeMatch`, `upgradeWallet`: one
    still in an open shop's cart is refunded, `itemCounts`).
  - **The Time chip** (Eric, Oct 13: "like a poker chip"; `useChip`): the squad's, kept from round to round, at most
    `items.chip.cap` (3) held. A player on a move being thought about taps it during their squad's move (in Pairs
    both partners share the board's), `seen` saying how many they saw on it so two at once spend one. It gives that
    move `chipSeconds` (30): the move's deadline that much later (`dutyDeadline`), and the bank held still for those
    seconds from the tap, not before the free seconds end (`chipWindows`); any of them unused is lost, never banked.
    Several stack. In sudden death it's the free seconds and 30 s more. The bank's run-out with chips:
    `bankTimeline`, `moveCutoffs` (a move a chip is holding when the bank runs out runs to the chip's end), and
    `liveCutoff` for a tap during the half. Never automatic (Eric rejected an automatic trigger as confusing).
  - **The Stockfish token** (`useStockfish`): on your own decision this half (your move before it's made, your pick or
    vote before you lock in), paid at once; one a player a half (the final: one for the squad). Its lines are your top
    moves in your position, your side to move (`tokenLines`: blocked moves out, never a reply), shown to you (the
    final: the whole squad, `assistShownTo`), worked out on each such device. Logged in the match's `assists`, and the
    events' `assisted` say whose choice had them on screen (`isAssisted`): never brilliant, never fair-play evidence
    (`engineToken`).
  - **The shield** acts as the half is played: the first block placed against its squad that would take effect (the
    mercy rules and lifts weighed first) is "shielded": not in effect, its points still spent.
  - **Bots** (`botShop`, `botUsesStockfish`, `botChipTap`): a squad of bots shops a few seconds into its window, saving
    some rounds, spending most of its wallet in the final; blocks and Time chips most (chips up to what it may hold), a
    Stockfish token now and then. A bot uses one of its squad's tokens rarely (more when the engine's best stands out)
    and then plays the best move. It taps a Time chip on a move in sudden death (60%) or with under 20 s of bank (30%),
    0.7-1.8 s in, and thinks on into it. Never for a squad with people playing.
- **What the sim says** (`reports/squads-sim.md`, the time controls, Classic):
  - Median lobbies take 26.9 (Bullet), 33.5 (Blitz) and 35.9 (Rapid 5+2) minutes; 90th percentiles 34.7, 40.9 and
    52.6 (36 lobbies each; the 90th percentile swings 4-7 minutes between sets of lobbies). On the same 72 lobbies
    Rapid 5+2 runs 36.3 (90th percentile 45.3), against 5+3's 40.7 (51.3) and Blitz's 33.5 (45.5); Mercenary 37.4
    (48.2), against 42.9 (49.1) and 36.0 (41.6) (DECISIONS.md, "Squads: Rapid 5+2"). Mercenary on Oct 13's clocks:
    29.9, 37.8 and 43.9. Bullet can't reach 20: about 11 minutes of every lobby is reveals, votes and the
    bracket (shorter reveals in Bullet: 24.0, Eric's call). Through the real server a Bullet bot lobby took 32.9
    minutes (one 13-minute Relay match), its bots never out of time.
  - 17-31% of squads reach sudden death, mostly in Pairs, but only 0.2-0.5% of moves are made in it (the increment lifts
    a squad out); 0.3-0.7% of actions become random moves for want of time.
  - Bots use 1-2 same-move tokens a Pairs match, 76-80% refunded (Mercenary's blocks: `reports/squads-mercenary.md`).
  - The final's vote: a clear majority on 54-72% of moves, the coin on 11-18%.
  - Ties go to the bank, and no longer to the coin (0 of 258: banks are rarely both at zero).
- **Bots** (`bots.ts`): the existing bot engine (Stockfish's top moves, then `botPick` at a skill (since Nov 1 the
  temperature its name's rating plays like: `botRoster`, [crowd.md](crowd.md) "The bots"); blocked moves left
  out, `topAllowed`) for Relay moves, pair picks (never the partner's, unless it's the bot's own best move and an only
  move, `isOnlyMove` at `bots.sameMoveGap`, with a token left: then the same), and the final's votes (`botVotePick`:
  sometimes a person's pick on the squad, `copyHumanChance`). Blocks, sparingly (`botBlock`): the other squad's
  likely reply to the bot's own move (the engine line's second move), at `blockChance` a move or `sharpChance` for a
  capture or a check (shared among the players choosing that move), keeping `blockReserve` unless sharp, never one a
  mercy rule would lift. Winning, a bot plays with purpose (`squadBotSkill` caps its temperature; `candidatesFrom`
  breaks ties by the engine's order and plays a mate it sees). `squadBotThinkMs` paces a bot by its clock. Bots take
  Black when they choose Armageddon's colors. Since the time controls (Oct 13) a bot's think also stays within 90% of when
  its squad's bank would run out with all its moves going (`cutoffMs`, `liveCutoff` as the half begins; `bots.inTime`),
  so bots living on Bullet's increment near zero move in time instead of being cut off.

## Where the code is

| What | Where |
| --- | --- |
| Boards, end detection, material, mate in one, fast legal moves | `packages/chess/src/squads/board.ts` |
| Move blocks: what a block can name and costs, allowed moves, the mercy rules (`liftBlocks`) | `packages/chess/src/squads/blocks.ts` |
| Same-move tokens: the judge's verdict (`judgeTokenUse`), the breakdown's numbers | `packages/chess/src/squads/tokens.ts` |
| Squads, parties, the bracket, records, seeded randomness | `packages/chess/src/squads/lobby.ts` |
| Who plays where (Relay rotation, the pair schedule) | `packages/chess/src/squads/schedule.ts` |
| The votes | `packages/chess/src/squads/votes.ts` |
| Matches: setup, team clocks (bring in, drain, sudden death, carry out, views), duties, choices, blocks placed, visibility, resolution (tokens, the vote, blocks), clinch, ties, Armageddon | `packages/chess/src/squads/match.ts` |
| Squad bots | `packages/chess/src/squads/bots.ts` |
| Mercenary: earning, brilliant moves, wallets, the shop, catch-up, the bots' shopping, a token's lines | `packages/chess/src/squads/mercenary.ts` |
| The bot simulation | `packages/sim/scripts/squads-sim.ts` → `reports/squads-sim.md` |

## Settings

`SQUADS` in `packages/core/src/settings.ts`: sizes and boards, the votes (`clocks`: each time control's starting bank,
top-up, free seconds, increment and cap on a move; `clockDefault`; vote timing), `legacyCapSeconds` (a clock stored
before the time controls), `incrementOnMiss`,
`safetyCap`, `material`, `materialLead`, points, openings, `tokens` (per match, `refundGap`, `pawnWorth`), `blocks`
(`bankPerMatch`, `cost`, `castlingCost`, `maxPerTurn`, `liftBeforeMate`, `liftInCheck`), `final` (`tie`),
`armageddon` (the drawn final's fixed clocks), `noShowsBeforeBot`, `replacementBotSkill`, `bots` (choosing, same
moves, blocks, copying in the final, winning with purpose, pacing), `modeVote` (the bots' lean), `mercenary` (earnings, catch-up, the price step, each item's price and cap, what
each item gives, the token's search, the test wallet, the bots' shopping and token use), and the show times. A mode
gives a match its own block banks (`MatchSetup.blockBanks`: 0 in Classic) without touching the rules.

## Tests and tools

- Unit: `packages/chess/test/squads-lobby.test.ts` (squads, records, bracket, votes, schedules),
  `squads-match.test.ts` (boards, starts, the team clock: top-up, carry-over, the views, free seconds, the double
  drain, a bank running out mid-half, sudden death, the cap, the increment; the time controls: each option into every
  match, the increment banking, the cap, sudden death and the increment lifting a squad out, living on the increment,
  bots on Bullet in time, a match stored before them; Relay, Pairs, the safety cap, clinch, the bank tiebreak), `squads-final.test.ts` (the final's vote: majorities, ties, missed picks, nobody picking,
  visibility, copying, the clock, castling and promotion, the drawn-final Armageddon, replay, bots),
  `squads-v2.test.ts` (tokens: burn, the 0-token rule, refunds and their threshold, the breakdown's data; blocks:
  costs, the king, castling, several a turn, the mercy rules together with refunds, visibility, thinking time; bots'
  same moves and blocks), `squads-mercenary.test.ts` (the Mode vote and Classic's no blocks; coins, catch-up, the
  wallet carried on; the shop's caps, prices and putting back; the kit for the next match only; every item; the
  Stockfish token never showing the other squad's moves; fair play leaving assisted moves out; the bots' shopping).
- Sim: `npm run sim:squads -- [lobbies] [nodes] [clocks]` (about 30 minutes at the defaults; `SQUADS_SIM_SET`,
  `SQUADS_SIM_MIXES` and `SQUADS_SIM_OUT` for tuning runs; `SQUADS_SIM_SEEDS="5:00|1:00|2|3|20"` gives every option
  one clock's seeds, so candidates replay the same lobbies; each lobby's minutes are in the progress lines). Its tables are generated; the notes after the marker in
  `reports/squads-sim.md` are written by hand and kept across runs.

## Rules for this area

- No engine in the game's rules, but a token's refund, which takes the judge's numbers as data. Bots may use the bot
  engine; only the sim judges picks.
- Every random draw goes through `squadsRng` with its own name; never share a stream between decisions.
- `squadsLegalMoves` keeps each position's moves, read from chess.js's internals for speed as `legalMoves` reads them (rules.ts);
  the guard test in `rules.test.ts` must keep passing.
- Every number in `SQUADS`, never in the rules.

## The server (phase 2)

Built around the rules: the server never decides anything the rules decide (duties, deadlines, clocks, what a miss
plays, ties). The calls are in `DECISIONS.md`, "Squads, phase 2".

- **Objects.** One Durable Object per lobby (`SquadsLobby`, binding `SQUADS`) and one per party (`SquadsParty`,
  `PARTIES`; also Boss Battle's parties, kind "boss", and 50 v 50's, kind "crowd": [hub.md](hub.md), PLAY). The lobby's logic is pure (`squads-lobby.ts`, `SquadsCore`); the object stores it (the record under
  "lobby", each match under "m:<key>", only those that changed), runs its alarms and talks over hibernating
  WebSockets (`squads-do.ts`).
- **The queue.** `POST /api/squads/play` (one player) asks the Squads matchmaker (`squads-default`: the same Matchmaker
  object and queue as Crowd, so batches, admission and "busy, you're in line" work the same). Each ticket is a group,
  `{ size, pass }` (a party's with its members' `accounts`: its seats are for them, `party-seats.ts seatIsFor`). A lobby takes a group only if every party in it still fits the squads whole (`partiesFit`: the
  rules' own `formSquads` packing); otherwise the next lobby. Solo players are parties of one. One seat per account: a
  second connect takes over that seat; a seat token from another account is refused (`SQUADS_OTHER_ACCOUNT`). One held seat per
  account too (Dec 17): a solo player's ticket carries its account, and one whose account already holds a seat in the filling lobby, or
  sits there, is placed holding nothing more (`squads-do.ts reserveGroups`, `soloHolds`: in memory, the stored `solos` are unchanged), so
  one account pressing PLAY over and over can't hold the lobby's seats
  ([decision](../decisions/2026-12-17-holds-per-account.md)).
- **Bot work's trust** (Nov 10): a job never goes to two devices of one party, except a second party device as a
  checker when no outside device is free (agreement counts as one answer, `"one"`; disagreement goes to the server).
  No answer is shared between lobbies: every answer serves its own job (the never-written `TOP_CACHE` was taken out on Dec 3, the
  online audit). **The server picks its own top moves** (Dec 17): a verdict also asks `botWork.loneExtra` (3) of the quick look's moves
  neither device listed (`verdictMovesWith`; at most 15, in groups past 8 by `serverJudgeAt`; the devices' lists are cut to 12 first, so
  the 3 always fit) and keeps its best 8. **A token's or a
  brilliant's verdict on one party's word** (`how` "one") gets an engine-server spot check as soon as it's settled (`spotCheck`; the
  verdict waits for it up to `botWork.spotWaitMs`): its numbers decide, a device `JUDGES.soloBlame` points off is struck; no answer, the
  answer stands. **One check an answer** (Dec 17, the outside review): each answer taken on one party's word is put to the engine server
  once (`LiveMatch.checked`, by the bot work answered, `JudgeJob.src`). A verdict on bot work a lone party's sample has already sent
  (below, "Sampled"), or another token or brilliant has, waits on that request or takes its numbers, so one answer is one search and at
  most one strike a device. Both kinds of check count on Squads' own slice of the day (`ENGINE_SERVER.squadsShare`), and the reward hold
  (`fairHoldMs`, 18 s) outlasts the spot wait by 3 s.
  [decision](../decisions/2026-12-17-squads-server-top.md).
- **Parties.** `POST /api/squads/party` makes one (a 5-character code; the invite link is `/squads/party/CODE`). Up to
  4 connect to `/api/squads/party/CODE/ws`. The leader (the first in; the next if they leave, or are away past `PARTY_LEAD`'s hold after the game or a drop: [party-lead](../decisions/2026-12-30-party-lead.md)) sends `queue`:
  the party asks the matchmaker for seats for everyone connected under a fresh pass (again every
  `partyRetryMs` while busy), then tells them `placed { lobby, pass }`; a member who was away, or joined after PLAY, has no seat and
  stays in the party, open to them (`placedFor`, Dec 30). Each joins the lobby with
  `hello { party: pass }` and sits in one squad. The leader can queue again after a lobby. A party closes after
  `partyIdleMinutes` with nobody in it. **Boss Battle's party** (Oct 30) is the same `PartyCore` and Durable Object with kind
  "boss" (`/api/boss/party`): up to 3 in seats, READY, the leader's boss and difficulty, Kick, Promote, admins' bot
  members, and START making a private raid lobby instead of queueing (docs/decisions/2026-10-30-boss-party.md). The app no longer opens
  one (Dec 17: solo's party is bots on the device; friends play in the Battle Tower): the server's routes stay until removed.
- **A lobby's life.** waiting (people join until the fill time, MATCH_FILL_SECONDS as for Crowd, or 32 people) →
  filled (`formSquads`: parties whole, bots in every empty seat; the full grid for FRONT_DOOR.fillShowMs) → vote (Start,
  then Clock, on Crowd's vote machinery; bots vote; each result shows `voteResultSeconds`, 4.2 s since Oct 15, the
  winner's banner a second longer) → bracket (drawn; round 1's matches after `bracketIntroSeconds`;
  each later match `roundBreakSeconds` after its second feeder ends) → results. It closes as Crowd's lobbies do
  (LOBBY_LIFE): 15 minutes after its results, 60 if it never filled, 180 with nobody connected (a bracket left to its
  bots reaches its results in under an hour).
- **A half in real time.** `halfDuties` gives who acts and their deadlines; everyone gets `turn`. People `choose`,
  `lock` and `block` (refused after their deadline plus DEFAULT_SETTINGS.lateGraceMs); a block placed goes to everyone
  at once (`block`, with the squad's bank), a refused one back (`blockNo`). Bots act at `squadBotThinkMs` (a block, if
  any, just before their move). The half ends when `halfReady`, or when the last deadline of anyone still choosing has
  passed; `resolveHalf` plays it with each player's thinking time to their last choice, `noteActions` logs misses,
  everyone gets the `half` (every event public) and the show (`moveShowSeconds`, `pairRevealSeconds`,
  `finalRevealSeconds`), then the next half.
- **The judge for same-move tokens.** Each token burned goes to the judge as a bot-work job for the position it was
  played in (`requestJudge`, `LiveMatch.judge`): the half's own bot work on that board if it had any, else the
  remembered answer, else two devices (outside the match first, the token's own squad last), compared like any bot
  work. Once the pair's reveal is over (`notBefore`), the rules' verdict lands (`settleTokenUse`) and everyone gets
  `token` (the use, its verdict, both squads' tokens). No device answering: no refund ("no_judge"). A finished match's
  tokens are still judged, for its breakdown.
- **Team clocks** are the rules': `startTeamClocks` when the bracket is drawn, each match's banks from `planMatch`
  (topped up in later rounds), drained in `resolveHalf`, carried on by `settleTeamClocks` when a match ends. Every
  player gets every squad's clock (`teamClocks`, and `matchClocks` for squads playing): in the lobby view and a `clocks`
  message whenever a half begins or ends anywhere. During a half a screen runs a squad's clock down from the match's
  banks, its duties and who has locked in; the exact bank comes with each `half`. Out of time (the rules' `timeouts`) is
  a miss on the record but not a no-show, unless the person is gone (disconnected, no move).
- **Visibility.** Live choices go to each player as `visibleChoices` allows them: their own squad's, in every round.
  Blocks are public: placed ones (`block`, and `placed` in a `match`) and those in effect (`NetSquadsMatch.blocks`),
  with each squad's block bank and tokens, for everyone. Who has locked in goes to everyone (every squad's clock on
  screen needs who is still thinking).
- **Bots.** Every seat a bot plays (a bot, or a person's seat taken over) acts through the rules' `bots.ts` over the
  bot engine's top moves. The top moves come from players' devices (`botWork`, one job per board per half): two devices
  each, outside the match first, computers before phones, the least loaded and fastest, none holding more than
  `maxInFlight` unanswered jobs (the rest wait for a device to answer, the soonest-needed first). Boards in the same
  position (the first turn's starts) share one job, and each says how deep to search (`nodes`). Answers are checked (`cleanTop`) and compared exactly (the browser engine is
  deterministic). Two that disagree go to the engine server (one budgeted restricted search of their moves) or, without
  it, to a third device; the wrong device gets a strike (`strikes`: no more work). One answer stands after `graceMs`;
  none after `answerMs`, or no device at all: the server's own quick look (`fallbackTop`: material two plies deep and
  mate in one, no engine). A bot waits for its answer at most until `fallbackMarginMs` before its deadline, and (Oct 13) until 90% of when its
  squad's bank would run out (`liveCutoff`, `bots.inTime`): near zero a quick look in time beats a random move. Settled
  positions are remembered.
- **Missed actions and takeover.** The rules' `noteActions`: three misses in a row and a bot plays the seat. The person
  can `reclaim` it (from the next half). Leaving while their squad still plays hands the seat to a bot at once.
- **Resigning** (Oct 13; DECISIONS.md, "Resign: leaving a match in every mode"). `leave` once the lobby has filled is
  for good (`leaveForGood`): with the squad still in the bracket, a loss on the record at once at the worst place it
  can still finish (`worstPlacement`: 5, 3 or 2; no reward; never the squad's later place), "left" saying `how` and
  `result`; before the bracket (the votes), nothing recorded; the squad already out, it just goes. Someone who comes
  back with the seat's token gets `error` with `left`. **When nobody is left** (everyone left, or gone longer than
  `LEAVING.awayMs`; someone away otherwise keeps the three-misses rule) the lobby ends at once (`wrapUpIfEmpty`:
  anyone still seated recorded as leaving, `wrapped`, `keepMs` 0) and closes.
- **Armageddon.** A drawn final: the rules' `armageddonChooser`; that squad's people pick a color during
  `armageddonIntroSeconds` (the last pick stands; nobody: the bots' Black), counted from the end of the last half's show (Dec 31), then `startArmageddon`.
- **Spectating and leaving.** Everyone gets every match (the tiny boards: `shownMatches`, the latest round that has
  begun with its finished matches checked, and every match being played; a next round's match waiting out its break
  joins when its round begins, Nov 9). A knocked-out squad's people watch on, or
  `leave` (their socket closes) and queue again.
- **Who's watching** (Eric, Oct 14; DECISIONS.md, "Squads: jump to my next board, and who's watching"). Each screen
  sends `view` (the match and board it shows full size, or none) only when that changes, and again after a reconnect.
  A dropped connection says "Reconnecting…" in the status line (`link.ts`, shared with every match, Dec 21), and a choice, lock or vote the server missed goes again, a Leave too (`partingWord`, Dec 24; a party's socket is watched the same way).
  Shown again after more than `WAKE.awayMs` hidden, it asks for the lobby afresh (`sync`) on the same socket, so a phone's clocks are right after a sleep (Dec 30).
  The lobby keeps each person's board in the record (`views`; a view naming no board here counts as none). Each screen
  hears only about the board it shows: `viewers` with the people showing it now (people only: bots never send `view`;
  you among them), when that changes, and whole (`full`) when it has just moved there. At once if the last round went
  out more than `SQUADS_LOBBY.watching.coalesceMs` (1 s) ago, else when it's that old, with everything that changed
  meanwhile (`viewsDirty`, `viewsFresh`, `viewsSentAt`, an alarm): at most one a second to anyone, however many switch.
  Someone who disconnects or leaves drops out; back, their screen says again what it shows. Viewing stays free: anyone
  may watch any board once they've moved (ROADMAP.md keeps the question of limiting a teammate's board open for
  players).
- **The Squads rank** (mode ranks PR 4, Nov 30; on for players since Dec 5: [ranked.md](ranked.md), "Mode ranks"). Too many leaves
  lock Squads' queue and a party's Find match, as 1 v 1's lock 1 v 1.
  In a matchmade lobby, each person's Squads record is read as they take their seat (`SquadsRecord.modes`); at the fill, a squad
  with people has its bots play at their mean rating, and a person's seat a bot plays (left, three misses) at theirs
  (`seatBotSkill`). Each reward carries its time (`queuedAt`) and goes in at once (XP, coins, crates, its results row); its person's
  rank follows in its own batch, at once when its place can be compared, else (another squad with people still able to finish level
  with it) the rank alone waits in the queue for the rest of its round (`rankOnly`, `results.rank_wait`; Dec 2). A squad whose people
  all left during the votes isn't compared with. A leave once the bracket is drawn: the worst place the squad could still finish, a
  fee and a mark (mode "squads"); the teammates keep the squad's.
- **Placements and rewards**. When the bracket decides a squad's placement, each person on it gets a results
  row (mode "squads", placement 1, 2, 3 or 5 of 8 squads) if signed in, and `SQUADS_LOBBY.rewards` (crates of the newest series
  since Nov 9, each opened with a crate key) if still playing their seat and they played at least half of its turns (`turns`:
  theirs, a bot's and missed ones; else "No placement rewards: you played fewer than half of your moves.", at every place; `underHalf`). The placement's coins follow the
  same rule. XP, coins, quests and streak count only their own moves (Dec 24: [2026-12-24-squads-own-moves.md](../decisions/2026-12-24-squads-own-moves.md)). **Coins since Nov 25** ([2026-11-25-play-coins.md](../decisions/2026-11-25-play-coins.md)):
  the lobby's play coins and its placement's bonus (`PLAY_COINS.bonus.squads`: 40, 25, 15, 5; never the win's 15 too), paid with its
  XP in `writeReward` (keys `coins:squads:<code>:<made>:<ledger id>`, `coinsbonus:…`); the end screens show them in the coin strip under
  the XP box (Nov 25: [2026-11-25-coin-strip.md](../decisions/2026-11-25-coin-strip.md)); `squadsRewardLine` says only the crates. The "placed" message's `coins` stays 0 (for apps from before). Nothing in
  a test lobby or after a test control. At least once (Nov 6): each stays in the record until written (retried every minute;
  the lobby keeps its code up to 24 h for it), and pays once (ledger key `squads:<code>:<made>:<ledger id>`). Its XP and coins (one
  grant) hold it up too, until `MATCH_SAVE.strictMinutes` (30) after its first failed write (`SquadsReward.failedAt`; `writeRewardQueue`):
  then it's written without them, logged, as a 50 v 50 result's are (Nov 25, the review's M1). A failure marks every reward still
  waiting, not only the one that failed, so the queue shares one window: a lasting fault holds the lobby's rewards 30 minutes, not 30
  each one after another (the delta review's N2). A reward written half by the code before
  Nov 25 (its old coins leg in) never pays play coins on top (m3). **One party's word
  (Nov 10):** a squad whose own match's bot work only its own party's devices answered, no other party's up (a lobby of one party
  and bots: all its squads; `SquadsRecord.unvouched`, by squad), is noted in the logs and paid its crates as any (Eric, Nov 10: "If
  you play with just all bots, you still get rewards from that"; the daily cap bounds it), and since Nov 25 its coins by the solo rule
  (the minutes XP paid, no placement bonus: `XpGame.soloCoins`; the review's m2: the old 5-a-day coin cap that bounded it is gone); a late answer is still compared (the server's verdict strikes the one further; no server: a referee device of another party, as in time); at most `SQUADS_LOBBY.rewardsPerDay` (5)
  paying lobbies a UTC day per account pay crates (checked as it's written; past it the placement is sent again with none; its coins
  still pay). The placement says why (`placed.why` "daily", `NO_REWARD` in Squads.tsx: "No crates: …"). docs/decisions/2026-11-10-boss-and-lone-devices.md.
  **Sampled (Dec 17):** `botWork.loneSample` (0.15) of the jobs settled that way, drawn from the lobby's seed and the job's id, also go
  to the engine server (`sampleLone`: the answer's moves, its best first, and `loneExtra` (3) of the quick look's it left out, searched in
  groups past 8 by `serverJudgeAt`). `JUDGES.soloBlame` points or more off (`topLossGap`, losses from each list's own best): a strike, no
  crates for the squads it moved (`loneLie`; a queued reward loses them too, its person sent `placed` again with no reason), and a watch
  case on the device's account (`loneWhy`, by account: `writeLoneStrikes` writes each as it's found and takes it out, on its own, never
  with the owner's reward row, which may be long written if they resigned). A reward waits for its squad's sample up to `fairHoldMs`
  (18 s: longer than the engine server's `requestMs`, 12 s, so a slow answer still comes before the crates are paid). The checks count on
  Squads' own slice of the day's searches (`ENGINE_SERVER.squadsShare`, a tenth, the row `<day>:squads`; `squadsPool`), never the 50 v
  50 judges' audits' and never a match's; that slice spent, a check goes unanswered and the answer stands (`squads.checksSpent`). Tests:
  `squads-lone.test.ts`, `engine-server.test.ts`. [decision](../decisions/2026-12-17-squads-lone-sample.md).
- **Test controls** (Eric). Admins (ADMIN_EMAILS), or anyone where the Worker variable SQUADS_TEST is "1" (local and
  e2e, never production), while `SQUADS_LOBBY.testControls` is on (`squadsTestAllowed`): `nextRound` in a lobby (the
  rules' `endByMaterial` on the earliest round's matches, the next round 3 s later; in the votes: they close), and a
  test lobby, `POST /api/squads/lobby?start=votes|relay|pairs|final&clock=bullet|blitz|rapid` (a time control; the old
  fast, normal and long map to them, an unknown id gives Blitz) or `clock=BANK,TOPUP,FREE,INC[,CAP]` (a team clock in
  seconds; without CAP the old 20 s ceiling, so older links keep their meaning; `testLobbyOptions`), that fills 5 s after it opens, skipping the rounds before (squads with more people go
  through). For tests also `fen=` (the first round's boards start there: a legal position, White to move),
  `bots=strong` (every bot at the strongest skill, never a random move: Nov 9), `bots=blocks` (bots block whenever they can; `bots=strong,blocks`
  for both), `seat=white` (the opener, the first person to join, plays White on their first board; a test that adds players waits for its own seat first) and `blockPoints=N` (Mercenary, 0-20: every
  squad starts every match with N block points; none otherwise, so a test can block in round 1). `mode=mercenary|classic` sets the mode
  (no Mode vote); without it the Mode vote is held and the bots sit it out, so the opener's vote decides. A Mercenary
  test lobby that starts at Pairs or the final gives the squads still in a test wallet (`mercenary.testWallet`) and an
  intro of `SQUADS_LOBBY.testShopSeconds` to shop in. `start=votes` (Eric, Oct 12) fills the moment its opener
  connects (`fillAt` = now): seated, bots in every other seat, the first vote after the full grid's moment, then the
  whole tournament.
- **Open (Eric, Oct 18-19, after playtesting):** blocking felt chaotic; since Oct 19 there are no block points to start
  (the shop's only, two about a whole wallet), so none in round 1. Whether to drop it altogether, and how Mercenary
  may be reworked (spending between rounds stays a good idea), is still open.
- **Mercenary** (the record's `wallets`, one per squad; `botShop` times). Each half's "coins" events go into the
  wallets (`earnFrom`), and everyone gets `wallets` (every squad's: coins, earned, cart, bought, its shop). A squad's
  shop (`shopOf`) is open from its match's end until its next match's first half (the other match feeding it, then
  the round break): `buy`/`unbuy` from any of its people, refused (`shopNo`) when closed, capped or short; each
  purchase goes to the squad's people as `bought` (who, what, the price). As a match of round 2 or the final is set,
  catch-up (`coins`, why "catch_up", to everyone). As its first half starts, each squad's cart comes in as its kit
  (`bringKits`: `takeCart`, `applyKits`; the match again to everyone). A Stockfish token: `assist` from a person with
  a duty (`useStockfish`; refused `assistNo`), then to everyone `assist` with the use (who, where, `shownTo`) and
  both squads' tokens left: the lines are worked out on `shownTo`'s own devices; nothing about them crosses the
  server. A Time chip: `chip` from a person with a duty (`humanChip`: `useChip` against the move's live cutoff,
  `liveCutoff` with the half's `at`; refused `chipNo`), then to everyone `chip` (where, who, when, both squads' chips
  left, the move's new deadline); the half's view carries its `chips`, every deadline and the half's end count them
  (`dutyDeadline`), and the chips a squad didn't use go back to its wallet as the match ends. A brilliant move is asked of the judge like a token (`requestBrilliant`: the half's own bot work on that
  board, else a remembered answer, else devices for a person's move; bots' moves only from work already done); its
  verdict after the show, `coins` (why "brilliant", the move and who found it; `capped` with 0 coins past the squad's
  cap for the match) to everyone. Bots: a squad nobody is
  playing (`botRun`) shops `mercenary.bots.shopSeconds` into its window (`botShop`), now and then uses a token
  (`botUsesStockfish`: then the best move), and plans a Time chip tap as a half starts (`botChipTap`, `botChips`),
  thinking with its time; never a squad with people playing.
- **The protocol** (`packages/chess/src/squads/protocol.ts`, `SQUADS_PROTOCOL` 7, typed; 6: the time controls, a
  clock's `capSeconds` and a match's `capMs`; 7: "left" with `how` and `result`, "error" with `left`): a lobby socket gets
  `welcome`, `lobby` (seats, squads, bracket, rules, every squad's clock and wallet), `vote`/`voteCast`, `match` (a
  match in full, as you may see it: tokens, block banks, blocks in effect and placed, the token log; its mode, each
  side's free seconds, kits, Stockfish tokens and shields left, the tokens used and being used, coins this match),
  `turn`, `clocks`, `choices`, `half`, `choiceNo`, `block`, `blockNo`, `token`, `assist`, `assistNo`, `wallets`,
  `bought`, `shopNo`, `coins`, `placed`, `results`, `viewers`, `botWork`, `left`, `error`, `closed`, and sends `hello`,
  `vote`, `choose`, `lock`, `block`, `assist`, `buy`, `unbuy`, `armageddon`, `speed`, `botTop` (each line with its
  reply), `reclaim`, `leave`, `sync`, `view`, `nextRound`. (`view` and `viewers`, Oct 14, are optional both ways, so
  they came without a new version: an app that never sends `view` isn't shown watching, one that doesn't know
  `viewers` ignores it.) A party socket
  gets `welcome`, `party`, `error`, `closed` and sends `hello`, `queue`, `cancel`, `leave`.
- **Not yet:** the live line doesn't count Squads lobbies or their players (nor does the matchmaker's overload limit);
  no quick chat in Squads lobbies.

| What | Where |
| --- | --- |
| The lobby's logic (seats, parties, fill, votes, bracket, halves, bots, Armageddon, rewards, test controls, views) | `packages/server/src/squads-lobby.ts` |
| Checking and comparing devices' answers; the server's quick look | `packages/server/src/squads-bots.ts` |
| Parties (pure) | `packages/server/src/squads-party.ts` |
| The lobby's and the party's Durable Objects | `packages/server/src/squads-do.ts` |
| The Squads queue (groups seated whole) | `packages/server/src/matchmaker.ts` (`seatSquads`) |
| Routes (`/api/squads/*`) | `packages/server/src/index.ts` (`squadsRoute`) |
| Results and rewards in D1 | `packages/server/src/accounts.ts` (`recordResult`, `grantReward`) |
| The protocol | `packages/chess/src/squads/protocol.ts` |
| A headless player (tests, the full-lobby run) | `e2e/squads-client.ts`, `scripts/squads-headless.ts` |

Settings: `SQUADS_LOBBY` in settings.ts (the bracket's intro, rewards, bot work, the test controls' switch and test
fill, parties, `watching`: who's watching and the jump); Worker variables `MATCH_FILL_SECONDS` and `SQUADS_TEST`.

Tests: `packages/server/test/resign.test.ts` ("resigning in Squads": mid-bracket, in the votes, the last one out and
everyone away), `packages/server/test/squads-lobby.test.ts` (seats and parties, the fill, votes, the bracket, a full bot lobby
to its results, halves, deadlines, takeover and reclaiming, leaving, team clocks and sudden death, ties, the final's
visibility, Armageddon, the test controls, rewards, bot work on devices), `squads-v2-lobby.test.ts` (tokens through
the server and the judge on devices: refunded, kept, no judge; blocks placed, seen, paid, refused, lifted, in effect;
the final's vote with a block; test lobbies' position, strong bots and White seat; what each side sees),
`squads-clocks-lobby.test.ts` (the time controls: whichever option the Clock vote picks, the lobby plays it; a whole
bot lobby on Bullet in time; a test link's clock by name, old ids and numbers; a lobby stored on the old Normal clock
playing on to its results), `squads-mercenary-lobby.test.ts` (the Mode vote; every wallet to everyone; one shared wallet, purchases live to the
squad, caps, putting back, closed once the match starts; the kit; catch-up; the Stockfish token and a shield through
the server; bots' shopping; a whole Mercenary bot lobby's coins adding up), `squads-queue.test.ts` (the queue,
parties, D1 rewards), `squads-do.test.ts` (the Durable Object: storage per match, fair play's picks under their own key,
restart, closing), `squads-fairplay.test.ts` (fair play: [fairplay.md](fairplay.md), "Squads"), `squads-watching.test.ts` (who's watching: a board shown, a switch, nobody, only your own board's news, a
burst coalesced to one message a window, views naming no board, disconnecting, coming back, leaving, an app that never
says); e2e `e2e/squads.spec.ts` (a party through the real server; a test lobby at the final; fair play's record of a real
lobby's picks: [fairplay.md](fairplay.md), "Squads");
`e2e/squads-test-tools.spec.ts` (the start link and Cheat lines, and a player without them); `e2e/squads-v2.spec.ts`
(a token burned and refunded, a block and its arrow until they've moved, Cheat lines while blocking);
`e2e/squads-clocks.spec.ts` (the Clock vote's cards in chess form, whole at 320 px; the winner on the match's card,
in its deadlines, and the clock line whole at 320 px); `e2e/squads-watch.spec.ts` (Jump to my next board on by
default and switched off, remembered; a headless teammate showing your board: his pawn, dressed, and the eye over it,
the board not moving, gone when he looks away or disconnects); `e2e/squads-mercenary.spec.ts` (choosing Mercenary in the Mode vote, earning coins, the shop between rounds, a
Stockfish token and a shield); `e2e/squads-replay.spec.ts` (move replay: coming back to a board in Relay the missed
moves replay with their players' name tags, then the clock; a tap skips it and starts your move; off, no replay and the
same free time; the button's trail; the first-time tip and "Don't show this again"); unit: `packages/chess/test/squads-replay.test.ts`
(the free-time rule), `packages/app/test/move-replay.test.ts` (the frames, the pace, the tags, the clock on and off). The full-lobby run: `npx tsx scripts/squads-headless.ts
--url http://localhost:8787 --device` against `wrangler dev` (`--var SQUADS_TEST:1` for test lobbies, `--var TEST_SWITCHES:1` for `--pool`).

## The screens (phase 3)

The calls are in `DECISIONS.md`, "Squads, phase 3: the screens". Phone and computer, light and dark, in the front
door's look; every class is `sq-`.

- **The menu.** Squads takes Classic's spot: Crowd · Squads · Boss raid (Classic still plays with `?mode=classic`).
  With Squads picked, the home panel (in the Matchmaking row's place; Oct 18) has **Solo queue** (picked at first:
  PLAY is the solo queue, `POST /api/squads/play`; busy: the queue's "you're in line" screen) and **Party** (it opens
  the party sheet at once, as does "Play with friends", and PLAY opens it while picked): create a party (its code and invite link,
  `/squads/party/CODE`, copy or share), or join by code or link; the members (leader, connected); the leader presses
  PLAY for everyone. When the party is placed, everyone joins the lobby with its pass, the party's socket closes, and
  after the lobby "Back to your party" reconnects (the leader queues again; a reload in the lobby keeps it, `seatPartyKey`). A full party sends
  you back to the join form with why. The card of a party you're in shows from its first frame as
  this device last knew it (`PartyClient.last`), PLAY greyed until the server answers, and is one size whoever leads and in line (Dec 24). A party found closed (Squads' or 50 v 50's; an old Boss Battle one goes
  without a word, Dec 30) is forgotten by this device at once (`forgetParty`, squads.ts), so "That party has closed." shows once, never on
  the next visit (Nov 18, `2026-11-18-closed-party-once.md`). Escape closes the sheet as ✕ does, from
  its first frame (leaving a party made while it was open; `2026-10-16-flaky-e2e-batch-4.md`).
- **The waiting room** is the home screen's queue (as Crowd's), 32 seats: you, then your party (dashed), then people as they join (`waitingOrder`),
  then the eight squads of four once bots fill, in one box that keeps the larger size of the two from the start, so nothing moves (Dec 17,
  `.sq-room`; the count keeps room for two digits, Dec 22; a computer's squads span the column, four across). Its Exit with "Keep me in the queue" (Nov 10, [matchmaking.md](matchmaking.md)) lets you
  browse still queued: home's rows say "Searching · Squads", "Solo queue · 5 of 32" (or Party, with "Bots fill the empty seats in your lobby after 60 s" over PLAY); Start with bots greys ("Soon"). **The votes** use Crowd's vote board (`VoteScreen`, given Squads' own
  votes, no eval bar, no chimes or ticks): everyone's pawn on one side, three zones, three cards (on a phone each card 102 px tall, the
  tallest any vote has, so the strip under them never moves between votes: Dec 17).
- **Standings everywhere.** Every squad's name (display only, by id: Rooks, Knights, Bishops, Queens, Kings, Pawns,
  Towers, Crowns, each with a color), members, where it stands in the bracket, and its team clock counting down
  (`squads-view.ts`: `liveBank` runs a bank down during a half from the match's banks, its duties and who has locked
  in; ▼▼ when two moves drain it at once; the exact bank comes with each half). Sudden death turns red and pulses. A
  computer: a side panel (in the frame). A phone: a strip of eight chips (name and clock; two rows of four in a computer's column), tapped for the whole table
  and the bracket (the same panel in both: Nov 1, Eric: your own squad pinned at the top, then a thicker line, then the
  whole table as it stands, you in your place too, one list, your name bold; `StandingsPanel` in `SquadsParts.tsx`). The
  standings' foot has "Leave the lobby" (it asks again while your squad still plays: "Resign: a
  loss, and a bot takes your seat"). The match's top line ends in the match's control as in every mode
  (`MatchMenu`: the gear, with Sound, Animations and Resign, on a phone and a computer; `squadsExit` says what it offers), and the
  votes' top line too; resigning shows "You resigned" (your record, the bot in your seat), then Queue again or Home: an end screen since Nov 25 (round 2c: the headline, the flag, the buttons stacked, one gap, centered; the results' buttons stacked too).
- **On a computer** (1100 px and up with a mouse; Nov 26, [2026-11-26-squads-frame.md](../decisions/2026-11-26-squads-frame.md);
  `board-size.css`, "Squads' frame"): the 50 v 50's frame, reused. Eric's column rule ([eric.md](../rules/eric.md)): the standings,
  the board and the column beside it start and end on the board's two lines (its squares' top, and their foot with the clock's bar),
  with one 28 px gap either side of the board. No title line: the board line is the top strip, centered on the board. The score and
  round sit at the column's top, the replay button and the gear at its right end (under 1100 px across the whole top, Dec 22); a test lobby's "Next round" sits in the gap
  between the board and the column (Dec 23). The column: the tiny boards (two matches a row) on the board's top line, then the panel, a standing box to the board's foot
  (`board-foot.ts`). The panel holds your pick or vote, a gray "Waiting…" (`SlotIdle`) while there's nothing to pick, the rules line,
  and a Relay's turn order (at its top, its own height, so it's one size on every board whatever else the panel shows). The standings: "Squads · team clocks" in the strip, their rows in a box from the
  board's top to its foot (`.sq-standings-rows`, no box elsewhere), scrolling inside it where they're taller (Eric's laptop). The votes
  use the 50 v 50's vote frame (`VoteScreen frame`): its title is the top row, its line and cards are in the column, and then the
  lobby's votes (`VoteSteps`) run to the board's foot. Squads has no chat. Guard: `e2e/desktop-board.spec.ts`, "Eric's column rule…"
  (the votes, Pairs and Relay at 1536 × 730 and 1920 × 960). The match's board and tiny boards 44 px down, as the votes' (Dec 17: they sat
  8 px lower). **Without the standings' column** (Dec 18, under `SQ_SIDE`: 1280 × 800, 1366 × 768, 1440 × 900, a tablet on its side; "Squads'
  frame without the standings" in board-size.css): the side menu's edge to the board, the board to the column, and the column to the
  window's edge are one gap (what the board and the column leave, in three); the strip (two rows of four) sits in the column under the tiny
  boards (in the votes, under the cards), the panel (the votes' list) under it to the board's foot. Its check:
  `e2e/squads-three-boards.spec.ts`, "a computer window from 1099 to 1452 px…" (the lines and gaps from 1100 px, the votes at 1280 × 800).
  A phone, a tablet upright and a window under 1100 px keep the layout under it.
  In that narrow panel the bracket is three equal columns, its cards 11 px, and in the standings' column a Mercenary row is 12 px (who it plays
  11), so nothing in them is cut (Dec 22; `e2e/squads-mercenary.spec.ts`, "who each squad plays…").
- **A match** (`screens/SquadsMatch.tsx`): the score and round on top, the strip, every board in the lobby as tiny
  boards (`TinyBoard`, match by match, your squad's on a gold tint, YOU on your board and NEXT on the next board you'll move on (Relay skips a finished one, as the quick jump does: Nov 18); tappable only once
  you've moved or locked in: one opens full size with "Back to my board"; a new half that asks something of you brings
  you back), your board full size with « » through its moves (from its own start), and under it both squads' clocks
  with the free seconds counting down between them. The timer bar over the board is your move's deadline (no ticks).
  - **Which board** (Eric, Oct 18; `docs/decisions/2026-10-18-squads-board-number.md`): the big board has a thin
    accent frame, as its tiny board's ring in the strip, and the line above it starts with the board's number
    (`.sq-board-no`; more than one board only), white or black as you play that board (neutral if you aren't in the
    match).
  - **Quick board jump** (Relay; Eric, Oct 14 as "Jump to my next board"; Nov 5: an on/off row in the gear's list,
    `QuickJumpRow`, and in Settings → Squads with its line, `JUMP_NEXT_LABEL`, `JUMP_NEXT_INFO`; nothing of it under
    the board). On (the default, `watching.jumpToNext`;
    remembered on the device, `brc.squads.jumpNext`, `squadsJumpNext` in prefs.ts), once you've made your Relay move the
    big board goes to the board you play next turn, `watching.jumpAfterMs` (600 ms) later so your piece lands first
    (your move shows nowhere else until the half ends), unless you've opened a board meanwhile (your own included: a tap on any tiny board calls the jump off; Nov 9, the flaky sweep). Next turn's board
    finished (you'd scout it): the first board after it still going; none but yours: you stay (`studyBoard`). The line
    above the board says "Watching Board 3 · your next board"; a tap on your own tiny board brings you back ("Back to
    my board" is gone, Nov 5), and the jump comes once a half. **Your turn snaps the big board live** (Eric, Nov 9; docs/decisions/2026-11-09-squads-snap-live.md): when a new half asks your move on the board in view, that board's history goes back to live, even if you had stepped back with « while waiting (`MatchView`, `turnHalf`; check: `e2e/squads-three-boards.spec.ts`, "your turn snaps you live"). Off: you stay on your board until the game moves you. Pairs and the final have no next board.
    The half ending at once with your move (you were the last to move) doesn't call the jump off (Eric, Oct 18: it
    waited for the other half instead; `squads-watch.spec.ts` covers it).
  - **Who's watching** (Oct 14; `Watchers` in SquadsParts.tsx): right after the line above the board, a small pixel eye
    and the profile pawns (`Avatar`, with their items) of the other people showing that board full size, overlapping,
    up to `watching.shown` (4), then "+N"; their names on hover. Not you, not the board's own players this turn
    (`notWatchers`: whoever moves there this turn; a squad's waiting seat on 3 boards shows, Nov 9). Each pawn is the watcher's color on that board (white for anyone outside the match). The pawns
    stand a little taller than the line and spill into the gaps around it, so the board doesn't move as people come and
    go. Static, and it listens for who's watching itself (`client.onViewers`): a `viewers` message redraws these pawns
    and nothing else (each pawn memoized), never the whole screen; a clock tick or a move doesn't redraw them.
  - **Relay:** your move shows on your board at once and stays (no snap-back); "Moved · waiting for the half to end".
  - **Relay's match screen** (Eric, Nov 5; docs/decisions/2026-11-05-squads-three-boards.md):
    - **The tiny boards**: each match's 3 side by side, centered. A finished board isn't grayed: its border and foot in the winning squad's
      color with a check mark (`wonBy`, `.sq-done`); a drawn one neutral with "½". Every mark (YOU, NEXT, the check) sits in the board's own foot
      (`.sq-foot`), never over its squares or a neighbor (Dec 26).
    - **The top line**: the test-only "Next round" a tiny icon hard left (admins and test lobbies), and on a phone (every
      format since Dec 17, so it never pushes Lock in down) Cheat lines a tiny icon beside it (grayed when there's nothing to choose; its lines the arrows on the board).
    - **Under the board** only the pieces taken (Dec 30: their own line, beside the arrows on a computer), the move arrows (with the clocks' line) and **the turn order** (`TurnOrderBox`,
      `boardQueue`, `queueLine`, `whenText` in squads-view.ts; Eric's correction): one queue for the board on screen,
      all 8 players in the order they'll move on it, the next there on top (lit while it's their move now), each with
      their squad's color, a badge after the name (a person's 1 v 1 tier emblem and rating, read as they connect,
      `badgeOf` in squads-do.ts; a bot's 🤖, or a person's seat a bot plays for now: `client.botPlays`, `BotMark`, the same in every
      list, the "Pick with" line and the picks since Dec 26), when they move there ("now", "next", "in 2" … "in 8": `TurnRow.ahead`, from
      the schedule) and the move they last played (`lastMovesBy`; "—" before their first; a column wide enough for
      "exd8=Q+"; 5.4em at a computer's 14 px); a tap on a row shows that board at the position after it. Whole names, cut with an ellipsis. Your row:
      a bold "You", always whole, "Your turn · play now" while your move there is on, else "next" / "in N". All 8 everywhere (Eric,
      Nov 7): a phone's box fills the screen from under the arrows to its foot (the screen exactly `--app-h` tall, the
      board 26 px smaller for 6 whole rows at 390 × 664; where all 8 fit, the rows share the box, up to 26 px: Dec 17) and scrolls inside itself (`overscroll-behavior: contain`),
      never the page; a computer all 8, in the column beside the board. Never rebuilt (`Island`):
      its element is made once and moved into each board's view before paint, its rows kept by player and gliding to
      their new places (`useGlide`, FLIP, about 220 ms). No "Your move" box, no "Back to my board", no
      jump switch, no rules line there; whose turn it is shows in the queue. Pairs and the final keep their panel.
    - **Nothing cut off at the bottom** with a phone's browser bar (390 × 664, 393 × 659, 428 × 746, a short Android
      360 × 560: the tiny boards and rows a little smaller under 620 px). An upright tablet: the four matches' tiny boards on one line
      (Dec 17: at 768 × 1024 they wrapped and the turn order showed 4 rows; now all 8).
    - **The coach marks** (`CoachMarks`, `COACH_MARKS` in move-replay.ts; replaced the replay tip): at a Relay in a
      lobby joined from the queue (a test link: `?coach`; `?coachat=N` starts at the Nth), three tips one at a time, the
      rest dimmed, a ring and a short line to the thing: "Tap here for settings, like Quick board jump.", "Tap to replay
      moves: the last 2, all of them, or off.", "Tap a board to watch it. Tap yours to come back." A tap anywhere or OK
      goes on; the last has "Don't show these again" (Eric): ticked, never again on this device (`brc.squads.coach`);
      not ticked, again at the next lobby's Relay. They show from the round's intro and never over your turn: while you have a move to
      make they step aside (`paused`), and come back at the same tip once it's made (Dec 17).
      Drawn beside the match view, never in it: that is made again for each board, and the tips went back to the first (Dec 23).
    - **The tick** (`tickSecond`): only while your squad's real bank is in its last `SQUADS_LOBBY.tickBankSeconds` (5)
      and you still have a move to make, never in the free seconds (Eric: it "makes you panic").
  - **Move replay** (Eric, Nov 5; `move-replay.ts`, `components/MoveReplay.tsx`): back on a board (Relay, Pairs), the
    moves played there since you last played it land one by one on a board drawn over the big board (from and to marked,
    a name tag over each moved piece: who played it, one box size, a long name smaller, over 12 letters cut with "…"),
    within the extra free time (`SQUADS_LOBBY.replay`: 150 ms in, one every 450 ms, the last held), then the board as it
    stands. The line above the board: "Your move · Board 2 · replay 2 of 3"; the free pill shows the replay icon in
    place of "free" while the extra lasts; your move's panel: "4.5 s free (+1.5 s for 3 moves missed), then your
    squad's clock runs.". A tap on the board skips it (the same tap reaches the real board under it). **The replay
    button** (left of the gear in the match's and the votes' top lines; Nov 5, round 2: no box, only the drawn ring):
    a tap steps off (grayed, still) → the last 2 moves (your teammate's there and the reply; dots chase round it at the
    first button's pace, a short trail) → all since you last played there (twice as fast, a longer trail) → off. Off on
    a device's first match (`SQUADS_LOBBY.replay.mode`); per account on this device (`brc.squads.replay.<id>`: "off",
    "two", "all"; the first button's "1" reads as all, "0" as off). **When it plays** (Eric, Nov 5; `replayMoves`): as
    your move on the board starts, none if you were viewing that board when both of its last two moves landed (you saw
    them live; the board's move count when it came on screen tells it); otherwise the replay as set, never a partial
    rewind. The extra free time is the rule's, replay or not. The old first-time tip is gone: the coach marks say it.
  - **Pairs:** your pick green, your partner's live in blue; lock in. Their move too: "Same move: it plays for sure,
    and uses a token"; with none left the board won't take it ("No same-move tokens left: pick a different move").
    The reveal is Crowd's ghost-move reveal (`ShadeMoves`): both picks slide in with their pickers' names, a reel steps
    between them and lands on the coin's, then the move plays; the same move: one ghost with both names, no coin
    ("Same move: Qxd4 plays · a token used"). A refund a few seconds later: "Token refunded: only move".
  - **The final:** "Vote with your squad"; teammates' picks live as blue arrows with their names where they land
    (`PickTags`: one tag a square with a pill a name, whole up to 16 letters, yours green; `components/NameTags.tsx` keeps them on the
    board and apart, and a new pick never moves those already up; the reveals' names too, a tag a move. Dec 23), each with Copy in the panel; lock in.
    The pick list, then Lock in under it, in Pairs too (beside it only where the panel is 480 px or wider, a tablet upright: a
    container query); a phone's duty card is the panel's first. The final's card holds its height: each teammate's row is a Copy's height
    before their pick, so Lock in never moves (Dec 18). The final's board on a phone or tablet is `--app-h` − 372 px, − 402 with a one-column
    card (507 px wide and under) or 650 px tall and under (Dec 18). A Mercenary final on a phone or tablet
    also fits its coins' line: the board `--app-h` − 392 px (− 442 with a one-column card or at 650 px tall and under), Lock in and Block side by side in a one-column
    card, Block under Lock in in a wide one (Dec 17). The strip is two rows of four from 900 to 1099 px wide, names 11 px. The reveal: every pick as a ghost with its voters' names, then
    the most picked lands ("Nf3 plays · 3 of 4 votes"), or a reel between the tied moves lands on the coin's.
  - **Blocks** (`components/SquadsBlocks.tsx`): Block (with the squad's points) in the panel while your squad's move
    there isn't settled; their pieces that can be blocked are ringed with their cost; tap one, then a dot where it
    could go; as many as the points allow, then Done blocking. Every blocked move shows to everyone as an arrow from the
    piece to the square that draws like a move arrow, then keeps redrawing itself slowly and softly with a lock pulsing
    on it (`BlockArrows`, the beat kept from when it was placed), through your turn and theirs until they've moved.
    The line above the board says it for 3.6 s (`BANNER_MS`; 2.6 s before every banner got a second longer, Eric,
    Oct 15) ("You blocked Qd8–f6 (−3)", "Knights blocked your Qd8–f6", "Block lifted: it would have left no move
    (refunded)"). Each board keeps its own latest banner (`banners`, `bannerOn` in `squads.ts`), so an event on another
    board or in another match never cuts it short (until Oct 16 one banner was shared by every board and match:
    docs/decisions/2026-10-16-flaky-e2e-batch-3.md).
  - **Each squad's block points and tokens** under its clock, both squads (`SquadResources`); block points only for a
    squad that came into the match with some (`hasBlocks`), and the Block button likewise.
  - **The token breakdown** after a Pairs match (`TokenBreakdown`; between matches, and on the results): every use,
    refunded or not, why, with numbers ("Qxd4: refunded, every other move lost at least 3.1 pawns").
  - **Staging:** each match opens with a card over the board (its round, its squads, one line of rules, the lobby's
    time control, `matchClockLine`: "Blitz 3+2 · +2 s a move · max 15 s", the count);
    the final's is "SQUAD FINAL" with both squads' members. Knocked-out squads watch the final on the same screen.
    Armageddon: the choosing squad's people pick White or Black on the card (the times from settings).
  - A bot playing your seat (three misses): "Take my seat back" (`reclaim`).
- **The last move first (Dec 31, [2026-12-31-squads-last-move.md](../decisions/2026-12-31-squads-last-move.md)):** the results and the knocked-out card wait
  in the app for the deciding half's show (`SquadsClient.landing`), and Armageddon's card for a drawn final's (`holdArmageddon`). The server waits for neither.
- **Knocked out:** on a computer on the board's middle, as the shop (`--sq-off`, `useBoardOff` in Squads.tsx; Dec 24), at every size the round's card
  is hidden behind either, and back in its place once the shop is hidden. A sheet (drawn beside the match view, so it's made once whatever board is behind it: Dec 21) with your placement and reward: "Watch the bracket" or "Queue again" ("Back to your
  party" for a party). Through and waiting: a card and the bracket, every tiny board to watch. **The panel's own
  room** (Dec 23, `2026-12-23-squads-under-the-board.md`): on a phone, an upright tablet or a window 900 to 1099 px wide the panel is the room the
  board and its clocks leave and scrolls inside itself; the board never gives way. After a round: the card with its buttons, the bracket, then the
  turn order. On a phone or an upright tablet that card (`.sq-after`, 50 px) stays at the panel's top and the bracket scrolls under it: the panel
  scrolls just enough to show your squad's newest box whole, once each time the card or that box changes (`Bracket`'s `follow`). Anything else
  that scrolls to a box stops below the card by the box's `scroll-margin-top` (54 px). Both are whole at every key size.
  Its check: `e2e/squads-three-boards.spec.ts`, "after a round…". "Pick with …" over the board is one line, a long name giving way, and the
  final's card shows a name of 16 ordinary letters whole on a small phone too (11 px there): "long names…" in that spec. **Results:** every
  squad's placement and members, yours ringed, your reward, then Play again or Home (above the table since Dec 17, in reach without
  scrolling), the table, the tokens and the bracket.
- **Test controls on screen** (only when the server's `welcome` says `test`): "Next round" beside the title in a
  match, "Skip votes" in the votes (both the same tiny ⏩ icon since Dec 17). A test lobby: an admin's Party sheet has Start · Relay · Pairs · Final, and the link
  `/squads/test[/start|relay|pairs|final][?clock=bullet|blitz|rapid or BANK,TOPUP,FREE,INC[,CAP]]` opens one (admins on hunchess.com; anyone
  locally with `SQUADS_TEST`); `/squads/test` alone (or `/start`) is the whole tournament from the first vote.
- **Cheat lines** (test controls only, Eric Oct 12; known, left as is, Oct 18: on a phone the Cheat lines button pushes
  the "Jump to my next board" switch below the screen's fold; fine, as the test controls go once testing is done): a switch in the panel wherever you choose (`cheatLinesAt`: your
  Relay move, a Pairs or final pick, a block, Armageddon's colors). On, it draws the engine's top 3 in the position
  (`SQUADS_LOBBY.cheatLines`: moves, nodes) as arrows colored by rank (green, blue, yellow, as the power-up hints),
  each labeled with its evaluation for the side to move (`cheatEval`: pawns turned back from the expected score, or
  a mate), and lists them as "1 · Nf3 +0.8". While blocking, the lines are the other squad's moves after yours (your
  pick, or a teammate's; with none yet, the move handed over: `blockCheatFen`), the ones worth blocking. It stays on (`SquadsClient.cheatLines`, this device only) until switched off, searching
  each new position on an engine of its own (`ownEngine()`, never queued behind bot work). Nothing is sent; scoring,
  bots and the server never see it. A page whose `welcome` says no `test` never shows it, and the switch can't turn on.
- **The Mode vote** is Crowd's vote board with three cards: Classic, Mercenary, and "Coming soon" (dashed and hatched,
  its card disabled; a pawn dropped on it walks back). Players never see Mercenary (Dec 2): outside a test lobby its card
  is a second "Coming soon" in the same place (`PLAYER_MODE_OPTIONS`), and the server refuses a vote for it, its bots vote
  Classic and a result there counts as Classic (`squadsVotes`/`heldVotes`/`rulesFromVotes`/`botModeVotes` take
  `mercenary`, true only for a test lobby: `SquadsCore.mercenaryOffered`).
- **Mercenary on screen** (`components/MercenaryShop.tsx`; classes `mc-`):
  - **The shop** (`MercenaryShop`): a sheet at the foot of the screen, on the board's middle, while your squad's shop is open (nothing behind it
    dimmed), until your next match starts: the one line "Spend your coins on items for the next round or save them for
    later.", your squad's coins and the other squad's (with its cart), any catch-up, every item (its icon, what it does,
    the price now, how many of the round's cap are in the cart, − and Buy), and the last few purchases by name. "Hide"
    folds it into a pill ("Shop" and the coins) that opens it again. The first time an account sees it (on this device:
    `brc.mercenary.seen.<user id>`), a short explainer with "Got it".
  - **In a match:** a line in the panel with both squads' coins and what's left of their kits (Stockfish tokens,
    shields, Time chips); under the clocks each squad's block points (none in Classic), tokens and Time chips. On your
    move, a "+30s" chip button by your squad's clock; tapped (yours or a teammate's), that squad's clock jumps by the
    chip's time and counts it down while the bank stands still, and "+30 s" floats up from it for both squads (the
    timer bar takes the move's later deadline). On your decision: "Stockfish token · N left"; used, your top moves as arrows colored by rank
    with their evaluations and listed under it ("Your Stockfish lines"; in the final, a teammate's token shows the
    squad's). Blocking against a squad with a shield: the line under Block says so. The line above the board: a block
    a shield canceled (both squads) and a brilliant move ("Brilliant! Nf5 by Pam: +25 coins for Rooks"; past the cap,
    "Brilliant! Nf5 by Pam: no coins (cap of 2 a match reached)").
  - **The standings** show every squad's coins (the side panel; the phone's sheet).
- **Bot work on this device:** after `welcome` the page runs its engine speed check once (`engineSpeed()`, shared with
  Crowd's judges) and sends `speed`; each `botWork` job is searched on the engine pool (`topMovesAt(fen, n, nodes)`,
  every engine at once) and answered with `botTop`. A knocked-out player's page keeps answering while it's open.
- **Sounds:** the normal knocks for moves (the big board's own); `sqTick` in the last two seconds of your free time
  while you still have a choice to make (not blockers); `sqSting` when a squad on the big board enters sudden death
  (the moment its clock hits zero on screen, or the half's `sudden_death`), and again only once its bank has been back
  up to the low line (`LOW_BANK_MS`, 30 s): a squad living on its increment near zero runs out and is lifted again
  half after half, and hears it once. Both quieter than a move
  (`measureSound`, checked in e2e), both through mute, no chimes anywhere in Squads.
- **Rejoining:** the seat's token is kept per lobby (`brc.squads.CODE`); a reload or the app reopened at `/` goes back
  in while the lobby is on (`/squads/CODE` is its address); a reload there on the results shows them again, nothing counted up twice (`backAtEnd`, Dec 31).

| What | Where |
| --- | --- |
| The client: the lobby's and the party's sockets, local times, optimistic choices, bot work, sounds, who's watching | `packages/app/src/squads.ts` |
| What the screens work out (clocks run down, YOU/NEXT, the board to jump to, who's watching, standings, names) | `packages/app/src/squads-view.ts` |
| The waiting room, votes, bracket phase, knocked out, results | `packages/app/src/screens/Squads.tsx` |
| A match: Relay, Pairs, the final's vote, reveals, staging, blocking | `packages/app/src/screens/SquadsMatch.tsx` |
| Move replay: its frames and pace, who played each move, the button's setting and the tip's (per account) | `packages/app/src/move-replay.ts`, `components/MoveReplay.tsx` |
| Blocked moves' arrows, the block picker, pick tags, block points and tokens, the token breakdown | `packages/app/src/components/SquadsBlocks.tsx` |
| The party sheet | `packages/app/src/screens/SquadsParty.tsx` |
| Standings, clocks, tiny boards, the bracket, who's watching (the eye and pawns) | `packages/app/src/components/SquadsParts.tsx` |
| The Squads tutorial (Dec 23, admins only until `TUTORIAL.live`): a stand-in lobby on the device that runs the real rules with scripted picks and answers the app's own client in the real protocol, so the real screens draw it. A change to the rules, the protocol or these screens' `data-tut` marks reaches it. Tests: `tutorial-squads.test.ts`, `e2e/tutorial-squads.spec.ts` | `packages/app/src/tutorial/squads/` (`server.ts`, `games.ts`, `steps.ts`, `words/`) |
| The menu slot | `packages/app/src/screens/Home.tsx` (`MODES`, `chosenHomeMode`); routes in `App.tsx` |

Tests: `packages/app/test/squads-view.test.ts` (with the board to jump to, finished boards included, who's watching,
and the client's `view`/`viewers`), `squads-jump.test.ts` (the switch on by default, remembered, no storage); e2e `e2e/squads-play.spec.ts` (through the real server with its bots, on
a phone and a computer: Pairs, the final, a Relay half with the board's coordinates in their squares both ways up, Next
round, the party, the sounds). Frames:
`npm run frames:squads -- <dir> relay|pairs|final|block|token|menu|standings|clockvote|clockline http://localhost:8787` against `wrangler
dev --var SQUADS_TEST:1` (every painted frame, the big board's pieces and blocked moves' arrows logged per frame, a
GIF). Never beside an e2e run from the
same checkout without `--persist-to` a folder of its own: two local servers on one `.wrangler/state` lock each other's
storage (SQLITE_BUSY), and the e2e's lobbies fail.

## The design (Eric, Oct 10, 2026)

The brief, as given (calls marked "director's call"). Phase 1's own calls are in `DECISIONS.md`, "Squads".

**Changed since (Eric, Oct 14, Rapid):** Rapid 5+3 became 5+2, its long lobbies too long ("It shouldn't be 55
minutes"; DECISIONS.md, "Squads: Rapid 5+2").

**Changed since (Eric, Oct 13, time controls):** the Clock vote's Fast, Normal and Long became three chess time
controls, Bullet, Blitz and Rapid, each a team bank with an increment that banks and its own cap on a move
(DECISIONS.md, "Squads: three chess time controls").

**Changed since (Eric, Oct 12, Squads v2):** same-move tokens in Pairs, move blocks in every round, and the final a
majority vote of the whole squad, replacing Pick and Block below (DECISIONS.md, "Squads v2").

**Changed since (Eric, Oct 10, after phase 1's sim):** chess clocks replace the per-move pace and the move cap; one
Clock vote (Fast, Normal, Long) replaces the Pace and Length votes; every game is played to the end; ties in rounds 1
and 2 go to the squad with more clock time left (no Armageddon); a drawn final goes to Armageddon with White on more
time. A lobby should take about 20-40 minutes. Then option B: quick early rounds and a roomier final, each Clock
option setting both. "How it works today" above is current; the brief below is as first
given.


A new full mode in the Classic slot of the mode menu: Crowd · Squads · Boss raid. Squads of 4 play team chess.
No engine in the game: no move scoring, no God King, no power-ups. Playing to win.

### Lobby
- 8 squads of 4 (32 players). Parties of up to 4 by invite link or code, or solo queue into a squad. Bots fill any
  empty seat, teammates included.
- Bracket: round 1 = 4 squad matches on 16 boards; round 2 = 2 matches on 4 boards; final = 1 board.
- Knocked-out squads spectate the bracket or queue again. Rewards by placement (1st, 2nd, 3rd-4th, 5th-8th) with the
  existing coins and crates. Unranked to start.

### Pre-game votes
1. Start: the normal starting position / every board from the same opening / each board its own random opening.
   With random openings, each opening is played on two of a match's boards with colors swapped (director's call).
2. Pace: about 10, 15 or 25 seconds per move.
3. Length, for rounds 1 and 2 (Eric): play to the end / a move cap (director's call: 40 moves). At the cap, a board
   still going is decided by material count (no engine); level material is a draw. The final is always played to the
   end. A silent safety cap at move 120 (material) guards against endless games in "to the end" (director's call).

### Round 1, Relay (3 boards per match since Nov 5, 4 before; one player per move)
- Your squad is White on 2 boards and Black on 1 (or the reverse). Your squad's moves go round the ring of 4, each of
  your moves one board along from your last; one of you waits each turn (the original 4-board text: each turn one
  move, boards 1, 2, 3, 4, 1...).
- A turn has two halves: every board's White move, then every board's Black move. A half ends when everyone has moved
  or the timer runs out.
- If a board has finished, whoever's turn it would be on it sits that turn out (they scout).
- Screen: tiny boards across the top for every board in the lobby (the old TinyBoard/MiniBoard), your squad's 4
  highlighted, YOU and NEXT marked; your board full size; « » keep stepping through that board's moves. The tiny
  boards become tappable only after you have moved: tap to watch one full size, "Back to my board".
- Missed move: a random legal move is played (Eric: not playing must always hurt; since Dec 2 the timeout move, random again from a player's 3rd miss in a match), logged on the player's record;
  repeat no-shows are replaced by a bot.
- Board win 1, draw ½. A squad that passes half the points (2 of 3) has clinched: the match ends at once.

### Round 2, Pairs (2 boards per match, two players per move)
- The pair rule: both pick, each sees the other's pick, you can't pick the same move, a coin flip picks which plays
  (the existing reveal animation).
- Partners change every turn (1+2 & 3+4, then 1+3 & 2+4, then 1+4 & 2+3) and your board alternates.
- Missed pick: that slot becomes a random legal move, so the coin may play junk (since Dec 2 the timeout move, random again from a player's 3rd miss in a match).
- Clinch at 1.5 of 2.

### Final, Pick and Block (4 v 4 on one board, always to the end)
- On a squad's move: 2 of its players are Pickers (two different moves); at the same time 2 of the other squad are
  Blockers (two different moves of the side to move, so every block is legal). A coin flip makes one of the two
  blocks active. If the active block hits a pick, the other pick plays; otherwise a coin flip between the picks.
  Two different picks and one active block: a squad always has a move.
- Visibility (Eric, Oct 10; a setting so it can be reverted): Blockers' choices show live to everyone, both squads,
  as red arrows; Picks show live only to the picking squad. Everything can change until the timer ends (or all four
  lock in); the state at that moment is resolved.
- Roles rotate every full turn: each player alternates picking (on their squad's move) and blocking (on the other
  squad's), and partners cycle 1+2, 1+3, 1+4.
- Blocks from move 1 (Eric). Mercy rules (settings): no blocks when the side to move has 3 or fewer legal moves; a
  block is canceled if every other legal move allows mate in one. More rules only if playtests show anti-fun.
- Missed actions: a Picker who doesn't pick gets a random legal move in their slot; a Blocker who doesn't block
  forfeits theirs (if the coin lands on the empty slot, nothing is blocked). Both logged.
- Staging: everyone in the lobby watches; the reveal shows both picks as ghost arrows, the active block slamming
  down as a red lock, then the coin.

### Ties
- Round 1 at 2-2, round 2 at 1-1, or a drawn final: one Armageddon board (White must win, a draw counts for Black),
  played in that round's format, at the fast pace. The squad with less total thinking time picks color.

### Testing (Eric)
- An admin/test-only "Next round" button that ends the current round (boards decided by material) and moves on, and
  a test switch to start straight at round 2 or the final.

### Build order
1. Rules and a bot simulation (pure, no screens): rotation, halves, pairs, pick and block, mercy rules, clinches,
   caps, Armageddon, missed actions, votes; a sim report on game lengths per pace and length vote, how often blocks
   hit, how often the coin plays the weaker pick, mercy-rule triggers, total match time.
2. Server: squads lobby, parties, matchmaking, bots, the bracket, spectating, the test controls.
3. Screens: menu slot, votes, tiny boards and scouting, the pair and pick-and-block panels, the final's staging.
4. e2e and polish.
