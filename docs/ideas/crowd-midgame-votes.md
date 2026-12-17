<!-- Built Dec 3, 2026 (docs/areas/crowd.md, "Two votes during the game"). Eric's answers to the four questions: the pawn vote (look A), on
the pre-game vote's own empty board over the real one (a blur was tried: "Blur looks bad"); both sides together; "Extra time" on
screen; both extras may be spent on one move. Kept for the reasoning. -->

# 50 v 50: two votes during the game (design, Dec 3, 2026)

Eric, Dec 3: after the first cut, "another augment vote with the remaining players": **continue** from the same position, **restart
from a random opening**, or **restart the game completely**; "those two will extend the time"; "all the scores still stay the same no
matter what"; the opening allowance still applies to the new game's first moves. Near the end: "keep the time the same, or increase
the time per move ... twice as much per turn ... I just don't want to reduce the time", or **time banks**, "2 30-second time banks ...
to start", which extend only that player's time; "you'll definitely get more time to study the board, but you don't get more time to
think about your move."

Mockups (phone 428 × 746, laptop 1536 × 730): branch `stills/crowd-midgame-votes`.

## Questions for Eric (my recommendation first)

1. **The look of the vote.** **B (recommended):** the board keeps the game's position as it is and you vote with the three cards
   (under the board on a phone, in the column on a computer). **A:** the usual pawn board over the position, its pieces faded. With
   68 pawns over it, A hides the position you're voting on (`mv1a-*` against `mv1b-*`). B is also less code. Both votes use the look
   you pick.
2. **Who decides a restart.** **Everyone still in, both sides together (recommended):** most votes wins, a tie is drawn at random, as
   in every vote. The side that's ahead will tend to vote Continue and the side behind Restart; the cuts keep the sides the same size,
   so neither side has more votes. The other way is that a restart needs a majority of each side, which in practice lets the side
   that's ahead block it.
3. **The name.** The game already shows each player's **bank** (the clock's minutes, the scoreboard's BANK). Call your "time banks"
   **Extra time** on screen (recommended), so the two aren't mixed up?
4. **Extra time on one move.** **One per move (recommended):** your second 30 s is for another move, so the board waits at most 30 s
   past a move's clock. The other way lets someone use both on one move (60 s).

Every other call below is mine, made so it can be built; any of them is easy to change.

## 1. When the votes come, and who votes

- **Vote 1, "Play on or start over?"**, right after the first cut (after Black's move 14, 34 a side), once the cut screen's 10 s are
  over, before move 15. **Vote 2, "How much time from here?"**, right after the cut that leaves 4 a side (after move 33), in the same
  place. Each is tied to its cut (the 1st and the 6th of `CROWD_CUTS`), so a restart doesn't move vote 2. A game already over on the
  cut's move has no vote.
- **The people still in vote**, both sides together, one vote each (no changes, as in the pre-game votes). Players already cut watch
  it ("The players still in are voting.") and can't vote. Nobody votes: the left option wins (Continue, Same time). No person still in
  (everyone left was cut): no vote, and nothing changes.
- **Bots don't vote** in these two. Bots fill most seats today, and the pre-game votes' random bot votes would decide whether a game
  gets thrown away. In a solo game your vote decides. Their pawns (look A) join the winner with everyone else who didn't vote.
- **Ties** are drawn at random among the tied options with the match's seeded random source (`tallyVotes`, as every vote).
- **Its timer:** 10 s (the pre-game votes have 8; two more to look the position over), then the winner's banner (`voteResultSeconds`,
  4.2 s). Each vote adds about 14 s to every game.
- **Reuse:** `VoteScreen` with the game's position on its board (look B: no pawn layer), the same cards, card fill, counts, timer bar,
  banner and sounds. The two votes are `PregameVote` data in `votes.ts` (`MIDGAME_VOTES`); the lobby's `startVote` / `castVote` /
  `endVote`, the `vote` and `voteCast` messages (found by the vote's `id`, as `heldVotes` already does) and solo's vote flow run them.
  The old cut clock vote (`cutClockVote`, its `augment` message and `clockAfterVote`, off since the pre-game votes came in) goes, so
  there's one vote path.
- The board doesn't move: the vote's board is the game's (same size and place, phone and computer, as the mockups show).

## 2. A restart and the cuts

- **The cuts stay where they are, by the game's move number, counted on the new game's board.** After a restart the 34 a side play
  the new game from its first move to move 18, then the cuts at 18, 22, 26, 30, 33, 39 and 42 and the limit at 60 come as today. A
  restart from the start adds 14 moves (the new game's 1-14) and a random opening adds 10 (5-14). In code: `crowdStageRounds` counts
  that stage from the new board's first move, which the runner keeps.
- I looked at moving the later cuts back by 14 moves instead. With the move limit moved too, a restart adds no moves at all (Eric
  wants it longer), and without it all 14 extra moves land in the 1 v 1, where 98 people are only watching. The next cut would also
  come 4 moves into the new game, while the opening allowance still forgives most of each move, so it would be decided by the old
  game's scores. Keeping the schedule keeps today's rule that the first cut comes after the allowance is gone.
- **The opening allowance applies again by itself:** it reads the board's own move number, which starts over.
- **What carries over:** scores, streaks, power-ups and misses (the AFK count) are unchanged. **The clock's bank refills** to the
  time control's start, as at move 1: it's a new game, and the 10-14 extra moves would otherwise come out of the slowest players' banks.
- **Restart** goes back to this game's own start: the usual position, or the same Freestyle shuffle, or the same opening (its moves
  played out again). **Random opening** is a new balanced named opening, 4 moves a side, from the usual start: the pre-game Random
  opening's draw (`pickOpenings` inside `openingBalance`, never in check) from the match's seeded random source, never the opening
  this game began with. In a Freestyle game the middle card is **New shuffle** (another Chess960 start, `freshStart`), so the game
  stays Freestyle. White moves first after every restart.
- **On screen:** the old game's pieces fade out and the new start drops in (the pre-game vote's drop), then the opening's moves play
  one by one (eric.md, "The opening always plays out"). The board starts a new generation, so a phone that joins later replays the new
  game only.
- **How long it adds** (my estimate: a move of both sides takes about 2 × (¾ of the move's limit + 4.5 s of reveal); "up to" is every
  turn running to its limit). Phase 2's sim measures it, and the cards read one number a mode from the settings.

  | | Bullet 3+2 (10 s a move) | Blitz 5+3 (15 s) | Rapid 10+5 (20 s) |
  | --- | --- | --- | --- |
  | Restart (14 moves) | about 6 min (up to 7) | about 7 min (up to 9) | about 9 min (up to 11) |
  | Random opening (10 moves) | about 4 min (up to 5) | about 5 min (up to 6.5) | about 6.5 min (up to 8) |

## 3. The time vote

- **Same time:** nothing changes.
- **Double time:** from the 4 v 4's first move to the end, each player's clock is doubled: the move's limit, the seconds added each
  move and what's left of their bank. Every move then gets exactly twice the time it would have had, and nobody gets less.
  Bullet 10 → 20 s a move (+2 → +4 s), Blitz 15 → 30 (+3 → +6), Rapid 20 → 40 (+5 → +10).
- **Extra time** (Eric's "time banks"): each of the 8 gets two extra 30 s.
  - **Automatic:** when your move's time runs out and you haven't picked, your next extra 30 s starts by itself (one a move). Pick in it
    and your pick counts as usual. If it runs out too, the timeout move is played for you, a miss as now. A tap could easily be missed
    on a phone at the last second, which is the moment extra time is for.
  - **Only yours:** it doesn't come out of your clock's bank, and nobody else gets time from it. Only a player still connected gets it
    (someone gone doesn't hold the board up, as today).
  - **On screen:** two dots after the bank in the clock (●● → ●○); while one runs the clock turns amber and counts its 30 s, and your
    status line says "You're on extra time. Pick before it runs out." Everyone else sees "Waiting for Knightowl's extra time: 24 s left."
- **How the turn ends:** once every connected player of the side to move has picked or used up their time, extra time included. A
  teammate who has already picked can't change it (one pick each, as today); a teammate out of time with no extra left gets the timeout
  move. The other side watches the board longer and can study it, but their own clock hasn't started, and the position they'll move
  from isn't known until this move is played. Only the player on extra time gets more time to pick.
- **Can it be gamed?** Stalling is capped at 2 × 30 s a player, at most 8 minutes in a match. On extra time you see your teammates'
  picks for 30 s more; you already see them during your own time, it's 2 moves at most, and copying a teammate earns their score, never
  more (fair play's timing signal sees it as a long think). An idle player burns both extras, 60 s of waiting once, and then misses as
  today. Bots never run out of time, so they never use extra time. Premoves work as today.
- **In code:** the lobby moves a player's deadline out by 30 s when it passes with no pick (its lock timer re-armed at the latest extra
  time running; a pick inside it counts), solo the same; the `round` message carries each player's extras left, and a small message
  says when one starts (who, until).

## 4. The words (American English, docs/rules/writing.md)

- Vote 1: the line over the title "34 v 34"; "Play on or start over?"; under it "Your score stays the same whatever wins." Cards:
  **Continue** "Keep playing this position"; **Random opening** "Start over from a random opening, about 5 min longer"; **Restart**
  "Start over from the beginning, about 7 min longer" (the minutes are the mode's; Blitz's here).
- Vote 2: "4 v 4"; "How much time from here?"; "Tap a card to vote." (look B). Cards: **Same time** "Keep up to 15 s a move"; **Double
  time** "Up to 30 s a move instead of 15"; **Extra time** "Two extra 30 s each, for when your time runs out".
- In play: "You're on extra time. Pick before it runs out." and "Waiting for Knightowl's extra time: 24 s left."

## 5. Phase 2 (after Eric's OK)

One block in settings.ts (`CROWD_MIDGAME`: the vote's 10 s, the two cuts, the refill, 2 × 30 s, one a move, the double, the cards'
seconds a move per mode); the runner and the lobby (solo and online agree); the screens; the Handbook; unit tests for the rules and one
e2e in the crowd specs; test switches `?restart=continue|random|restart` and `?time=same|double|extra` (and `?augments=0` skips both);
the 50 v 50 sim once at one setting (game length, how often each option wins with bots). Lane: targeted (rules), unless the director
counts the extra-time message as the protocol's core (then full).
