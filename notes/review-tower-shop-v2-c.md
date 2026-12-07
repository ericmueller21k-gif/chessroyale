# Independent review: PR #1319, tower shop v2 phase C (the Crystal Ball and best-move tickets), head 494bd180

**Verdict: MERGE AFTER FIXES.** There's no blocker and no major. The Crystal Ball is spent on the server before any line shows, once, and
its lines never leave the user's own device. The ticket pay is capped and goes in the floor's own op. Phase B's leftover is fixed at its
cause. Four minors are worth fixing in this PR because each is small and in one place. m1 pays a ticket for a move Folio's Revision
crossed out. m2 lets a teammate earn one by copying the helped pick. m3 leaves a live menu row that does nothing. m4 is a result line that
reads wrong for anyone who already held tickets. The nits can go in the same round or a follow-up.

This was a read-only review, Opus at xhigh, about 50 minutes. I read the whole diff (37 files): core `settings.ts`, `tower-shop.ts`,
`match.ts`; chess `tower-best.ts`, `tower-uses.ts`, the runner's `useTowerItem`, `countBestMoves`, `finishRound` and the view; the
protocol; server `tower-shop.ts` (`ticketsOp`, `paidBy`, `useCrystalBall`), `tower.ts` (`useFloorItem`, `finishTowerFloor`,
`resultAgain`, `floorBattle`, `partyFloorWrite`), `lobby.ts` (`useItem`, `takeTowerEnds`, `revokePartyMember`, `connect`'s pass check,
`bossBattleSpan`, `noteFair`), `lobby-do.ts`, `fairplay-bosses.ts`, `accounts.ts`, `admin.ts`; app `solo.ts`, `net.ts`, `tower.ts`,
`TowerResult.tsx`, `Ticket.tsx`, `TowerItemChip.tsx`, the Handbook; and every new or changed test, the e2e, both area pages and the
decision note. I also read around the diff where the risk was: `applyOp`'s outcomes, `usedOf`, `resolveBoard`'s `power`, Folio's
`crossedOut` and Revision, `playOnBoard`'s captures, the runner's snapshot, `doneThisRound`, the party client's pick, `itemRows` and
`useNote`, and account-data's erase and download. I looked at the three key-size sheets. There are no `node_modules` here, so I didn't run
the suites. CI on 494bd180 when I finished: `chess (1)` and `chess (2)` are green, and `unit` and the 15 e2e shards (full-e2e) were
still running.

## What holds (checked, no finding)

- **The Crystal Ball can't be abused on the server.**
  - Solo: `useFloorItem` takes the ball only if it was carried into this floor (`usedOf` filters by `fight.items`) and the floor is a solo
    one (`fight.lobby` answers 409). `useCrystalBall` spends it with useTowerItem's own op id (`tower-use:<fight>:<ledger id>:crystal-ball`),
    guarded by "held" and "this floor still under way", with the ply as the ledger's source.
  - A second ask returns `replay` from `applyOp`, and the answer is yes only when the stored source is this ply. So the same ply answers
    yes again and any other ply answers no. That holds whichever path spent it first: a no-ply use or the result's `used` both write
    `tower:<fight>`, so a later ply ask answers no.
  - The tests send 50 asks on other plies and find one spend. One op a floor means one helped move a floor on a solo floor, whatever the
    device sends. The device marks the move helped and shows the lines only on the server's yes. A lost answer is safe: a retry on the
    same turn gets yes again.
- **A party's ball.** The holder is the sender's own account (`r.accounts`), so nobody can use another member's ball. It's refused once
  their pick is in or they called the King (`doneThisRound`), and in the strike and stall windows as other items are. `markUsed` refuses a
  second use. The `crystal` reply goes to that player alone (`this.send(playerId, …)`). The turn isn't dealt again and the clock isn't
  charged, because the code returns before `chargeTurn` and `nextRound`.
  - The lines are worked out by the user's own engine (net.ts `showHints`: `engines()` and `top.get`), so nothing about them ever reaches
    the room, its broadcast, spectators or a replay. The view carries only `used: {at, by}`.
  - The spend reaches the database through `takeItemUses`, once by index. The party test checks only the user is told, once, with 20 more
    taps changing nothing. `helpedMax` holds against a made-up list: the runner test lists five balls and gets three helped moves.
- **No power-up is spent.** Solo leaves `ballHint` out of `usedPowerUp` and the snapshot's `powerUp`. The party client never sends
  `powerUp` for the ball. Tower floors run on raid settings, which have no power-ups.
- **Fair play.** No tower floor records judged-move signals. A solo floor is played on the device, and `noteFair` returns for every
  party (`lobby.ts:5230`). So helped moves are outside judged-move strength, hard finds, timing and look-aways, as the God King's moves are.
  `usedOn` leaves the ball out, so a helped turn isn't a power turn for anyone else. `helpedOn` matches only that player's move that turn.
- **The boss records.** `items` and `helps` are added by `COLUMNS`. Old rows read NULL, and the admin row falls back to `item`.
  `bossBattleStmt` keeps only real item ids and clamps `helps` to 0..3. Erase deletes the rows by `user_id`. The download leaves the
  guard's battles out, as before, and account-data's schema pin lists both columns. `item` stays the guard's mark, so a floor with only
  a Crystal Ball still counts as a win, but not as the strongest boss or the highest floor. A party member's row gets their own items
  and helps (`bossBattleSpan`).
- **Best-move tickets.** `tower-best.ts` implements the design's rules 1 to 3:
  - your 9th move on;
  - the judge's best by a gap of 0.10, and you played it;
  - not a recapture on the square just taken on (`captures` keyed by ply, and Revision removes its own);
  - not out of check;
  - not decided (best between 5% and 95%).

  `countBestMoves` adds rule 4 from the round: no `power` (boss powers, the dice, menu items, the race), no `king`, `flag` or
  `lastStand`, and no helped move. It skips bots, keeps at most 3 per player, and the state stays in the snapshot.
  - `bestMoveTickets` pays 0 for junk and at most 3. `ticketsOp` adds it inside the floor's one op, so it's paid once and only on a win.
    Solo pays in the result's batch. A party pays through `PartyFloorEnd.best`, set only on "won", through `payTickets`.
  - The calibration test gets the design's numbers from the bank: 120 of 960, with 75 left out by rule 3.
  - The solo count is the device's word, capped at 3. That's what the design's "Who judges" says (see the nits).
- **Phase B's leftover.** `revokePartyMember` marks the admit `revoked` and keeps it. `connect`, the only place a pass is checked,
  refuses a revoked one, and a reseat still needs a pass. `pl.size` counts only admits that aren't revoked.
  - At results, `takeTowerEnds` tells a never-came member a free leave (`left`, 0 moves), and a member who came was told already.
  - The test kicks a never-came Bo mid-battle. His pass is refused. At the end his Slow Start is back and both copies' fights are clear.
- **Screens.** The menu sheet shows the Crystal Ball row ("Shows the 3 best moves.") whole inside the box at all eight sizes. The
  lines sheet shows the power-up's three arrows with their numbers and "⚡ Top 3", nothing moved. The result sheet shows "2 of them came
  from best moves." under the count with the button on screen everywhere. The line is there from the first draw (the match's own
  count), so the stack doesn't grow when the server answers.
- **The changed checks.** The PR body lists all four, and each is a real change of rule, not a weakened check. No test file named in
  `docs/rules/eric.md` is touched. No commit carries a Co-Authored-By. `packages/chess/test/best-move.test.ts` is back as on main.

## Blocker

None.

## Major

None.

## Minor

**m1. A best move that Folio's Revision crosses out still earns a ticket.**
- *Where:* `packages/chess/src/runner.ts:1638` counts best moves before the moves land. The crossed-out rounds are only known after the
  board loop (`:1678`–`:1691`), and only then get `power: true` (`:1702`).
- *How it fails:* Revision comes right after a crowd move that punishes Folio's last move by 1.5 pawns or more (`folio.ts` `revisionMeasure`).
  That move is nearly always the judge's best by a wide gap, in a game that isn't decided yet. So on a Folio floor (he's in the tower pool;
  the laptop sheet shows him) the move he crosses out usually counts as a best move. The board goes back, but the ticket stays. That breaks
  the design's rule 4 ("a turn a boss power touched never earns one"), and fair play already skips these rounds for the same reason. It's
  once a battle.
- *Fix:* work out each board's candidates where the count is now, because `lastCapture` needs the board before the move. Apply them after
  the loop, skipping the boards in `crossed`.
- *Test:* a Folio floor past move 9 where Revision fires (tower-best.test.ts's `gapEngine` with `bossPowerTest: "revision"` and
  `revisionFrom` low). The crossed turn adds nothing.

**m2. In a party, a teammate who copies the helped pick earns a best-move ticket.**
- *Where:* `runner.ts:1720` leaves out only the ball user's own move (`helpedOn(…, p.playerId, …)`). Decision note call 3 chose that.
- *How it fails:* a party sees teammates' picks live, and that's why `noteFair` records nothing from a party. Ann uses her ball and picks
  the best move. Bo sees her arrow and picks the same move, and his pick earns the ticket for what is in effect "a Crystal Ball move" (the
  design's rule 4). The stakes are low: tower-only tickets and at most 3 a floor. Copying a strong teammate can already earn one, but the
  ball makes the copied move certain.
- *Fix, least code:* on a turn where anyone's move was helped, count no best moves at all. Party floors record no fair-play signals, so
  "not a power turn" buys nothing there except other members' tickets that turn. Or the director records that copying is accepted.

**m3. In a party, the Crystal Ball row stays live after your pick, and a tap does nothing.**
- *Where:* `packages/app/src/components/TowerItemChip.tsx:58` (`useNote` knows only `play` and `struck`) and `BossDock.tsx:165`. In a
  party, your pick leaves the phase at "play", because picks can change until the turn resolves.
- *How it fails:* after you pick, the row reads "Shows the 3 best moves." and isn't greyed. A tap is dropped by `net.ts:1649` and the
  room (`lobby.ts:3564`, `doneThisRound`), with no word. Eric's rule is that a row shows greyed with why until it applies (eric.md,
  "Nothing hidden, nothing shifts"; the design: "Each row says what it does, or why it's grayed").
- *Fix:* add `picked` to `UseNow` (net: `myPick !== null`; solo never has a pick in during play). With it, `useNote` greys the Crystal
  Ball with a whole sentence such as "Your move is in.". Add the case to `tower-item.test.ts`. A still at one phone and one computer size
  is enough, since only the note changes.

**m4. The result's line "2 of them came from best moves." reads as part of your whole balance.**
- *Where:* `packages/app/src/components/Ticket.tsx:36` and `:89`. The line comes right after "You have N tickets." (the total).
- *How it fails:* anyone who held tickets before the floor reads "You have 37 tickets. 2 of them came from best moves.", which sounds like
  2 of the 37. The sheet can't show it, because its account had none (earned = total = 7).
- *Fix:* name the floor's tickets, e.g. `bestMovesLine(n, earned)` → "2 of the 7 you won came from best moves." (one ticket: "1 of the 7
  you won came from a best move."). Update the unit check in `tower-item.test.ts`.

## Nits

- `docs/areas/battle-tower.md:389`: the heading is doubled on one line (`## The Dice Block (built, Dec 6)## The Dice Block (built, Dec 6)`).
  `:176` lost its list indent ("most 3 (core `bestMoveTickets` …").
- The design's "Files and lane" lists `anticheat boss-guard.ts (the reason line names helps)`, but the reason line still says only "N wins
  with a tower item left out of these" (`boss-guard.ts:195`). The review page's row does show "(1 helped move)". Either build it or say in
  the decision note that the row is enough. `boss-guard.ts:39`'s comment still calls `item` a "piece item".
- The design's `noteFair` skip `towerHelp` wasn't built. That's right today, because `noteFair` returns for every party and fairplay.md
  says so. One clause in the comment at `lobby.ts:5230` naming the Crystal Ball's helped picks would keep anyone who later records parties
  from counting them. That's a comment, not a new check.
- The build brief says "no client-trusted counts", but the design (and this PR) take solo's `bestMoves` on the device's word. It's the
  same trust as the solo win itself, and it's capped at 3. One line in the decision note would record that the design's rule won and why.
- A solo ask that fails (offline, or refused) shows nothing and says nothing. The row stays live, and the player can't tell whether it
  worked. A short line on a "no" would help. This is optional.
- Handbook (`content.ts:372`): "A best move is the one move that's clearly better than the rest, from your ninth move on." ends on a
  tag-on phrase (writing.md). Suggestion: "From your ninth move on, a best move is a move that's clearly better than every other one."
- `tower.ts:834`: a result sent again now answers its tickets only when `taken.floor` is a number. A `last` saved without a floor would
  lose the tickets from the retry's answer, though not the pay. That's negligible before launch.

## The helper's calls (decision note)

1. Spending first with the ply as the ledger's source: right, and idempotent as built (`replay` plus the source check). This is the cleanest
   way to make "same ply yes, other ply no" hold without a new column.
2. One helped move a floor in play, with `helpedMax` as the runner's last guard: right. On the server, the real guard is one ball a floor
   (the solo op) and one ball per member (the room's carried list). The five-ball runner test proves the last guard.
3. A helped move isn't a power turn; only its user's move is left out: right for fair play (nothing is recorded on a tower floor
   anyway). For best moves it leaves m2 open.
4. The runner counts and the floor's ticket op pays: right, once and only on a win. Counting before the move lands is what lets m1 in.
5. Calibrated once at 0.10: matches the design (120 of 960, 75 left out by rule 3).
6. The result's line is known before the screen draws: right, and nothing shifts. The words are m4.
7. `items` and `helps`, with `item` kept as the guard's mark: right, and old rows, erase and download are all handled.
8. The kicked admit marked `revoked`: fixed at the cause, with no new way in, and tested end to end.

No change breaks one of Eric's standing rules except m3 (a row that's live but does nothing). No tower floor calls the Last Stand, and
the ball shows the same arrows and numbers as the 50 v 50 power-up, drawn by the same code.
