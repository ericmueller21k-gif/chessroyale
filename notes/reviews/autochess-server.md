# Review: two-player Auto Chess, the server's half (Dec 23)

Read: `claude/autochess-pvp` at **e5aa97b94**, `git diff 6d50ecc18...e5aa97b94`. One pass, read only.

**Verdict: MERGE AFTER FIXES** (1 and 2 below, both small). No player can reach either while `AUTOCHESS_PVP.live` is false, and ranked is not
affected, so merging first and fixing in the next PR would harm nobody. Both must be in before `live` turns on.

## Fix before merging

**1. A game between two idle tabs never ends, and after 3 hours its players can be put in a second game.**
- Where: `autochess-room.ts` `settle` (319) and `advance` (182): a round ends the game only at 0 HP, and a draw costs no HP (`economy.ts` `settleRound`). There is no limit on rounds or time. `queue.ts:137` `PLAYING_KEEP_MS` (3 h) says "no game is still running" past it, which is true for 1 v 1 and not here.
- Seen: two connected players who buy nothing draw every round (two bare kings). In a test of the real room and fight, 12 hours gave 912 rounds, 24 HP each, still going, with 11,847 alarms and 3,645 stored records.
- The object never sleeps, so one such game costs roughly $0.15 to $0.20 a day (my estimate from list prices) until a tab closes.
- With the real `Matchmaker`, a search 3 h after pairing made a second game while the first still answered `buy`.
- Fix: end the game with no winner after a set number of rounds or minutes (well under 3 h), or after a few rounds in a row in which neither player did anything. Add a test for it.

**2. Nothing tests who gets in.**
- Where: `index.ts` `autochessRoute` (951 to 966). I removed the pause, the sign-in and ban check, the admin gate and the block list from the route together: the 70 tests in the Auto Chess, kill switch, guest limit and ban sign-in files still passed. No other unit test names the route, and the e2e runs with test switches on, so the gate is open there.
- The code is right today (see "Checked and right"). The admin gate is all that keeps players out, so it needs a guard.
- Fix: one test through `worker.fetch`, as `kill-switches.test.ts` does for 1 v 1: a player gets 403 with and without a ticket, an admin gets in, a banned admin is refused, a block reaches the ticket's `blocks`, and `PAUSE_AUTOCHESS` answers 503.

## Follow-up (before `live`, best in the screens' PR)

**3. Buy XP sent twice buys twice.** `autochess-room.ts:419`, `pvp.ts:130`. Every other action names what it was made on; `xp` carries only the round. The comment at `pvp.ts:121` and the plan's "a resend does nothing twice" are not true for it. A resend after a reconnect would take another 4 gold. Send the XP or level the app shows, as `reroll` sends `done`. It is cheapest to change before an app speaks this protocol.

**4. Three more guards can break without a unit test failing** (each broken on purpose; the 25 Auto Chess tests still passed):
- `abandon` doing nothing (`autochess-do.ts:159`): Cancel just after pairing would leave the other player waiting out the 20 s.
- A chat ban ignored (`autochess-do.ts:216`).
- What a finished game shows of the other side: hidden pieces going on being revealed after the end (`autochess-room.ts:491`), and their move-step moves showing when the game ends in that step (`:499`).

A stranger given seat `a` also passes the unit tests, but `e2e/autochess-online.spec.ts` covers that one.

**5. The fight's watching time leaves out the cash-in's pause.** `autochess-fight.ts` adds up only the moves' times. The bot game's screen also holds the next move until a cashed-in pawn has been drawn (`AutoChess.tsx:738`). If the online screen plays the same way, a fight with cash-ins can still be playing when the result arrives. For the screens' PR to handle.

## Notes

- **State goes out before it is stored.** `AcRoom.message` sends, then `keep` stores. If that write fails, a player has seen a state the game goes back from. 1 v 1 works the same way, and a reconnect corrects it.
- **The fight's moves arrive ahead of the watching,** so a changed app can know a round's result early. Nothing can be done with it in that step.
- **One player gone 60 s while the other has just dropped** gives no winner (`autochess-room.ts:198`), even if the second was away one second.
- **Blocks are read when the search starts.** Someone blocked while both are already in line could still be paired. Two people wait in line together only when the line is held (the player cap, a failed seating).
- **`settings.ts:8937`** says beta testers can search. The code lets in admins only, as the decision note says.
- **Errors in this object log no game code:** `guardEntries` reads `this.record`, and this object keeps `this.room`.

## Checked and right

- **Ranked 1 v 1 and the other queues.** `openGame` is `duelOpenGame` line for line with the namespace passed in. `placePair` is the end of `seatDuel` unmoved in order: forgotten keys, both accounts stored, then both told. The key is now `info.uid`, which `duelTicketComplete` has already checked equals the player's. Same storage writes and object calls; the failure path (`putBack`), `told`, and the `searching` answer are unchanged for ranked, and `next` forces `autochess: false`. The queue, ranked object and kill switch tests pass (184 with the CI selection tests).
- **Made-up messages.** Each action is checked for its step, round, whole-number slot, real square, offer, gold, level and limits, on the sender's own side only. The seat comes from the socket's account. Size and rate limits apply before parsing.
- **What the other side learns.** Never gold, shop, rolls or hidden kinds. A reroll sends the other player nothing. Level, XP and the bench do show, as in the bot game, where the bench is Eric's call. Every roll draws a fresh random number, so one shop says nothing about the next.
- **The object.** `v9` follows main's last tag, `v8`, on Dec 23. The class is exported and bound in both places. A restart mid-fight works the fight out again with the same moves. A drop, a return, both gone, two tabs and a no-show all end or go on as written. Closing deletes the storage and the alarm.
- **Fight cost.** 12 fights between full level-10 boards took 0.1 to 3.2 s here, the longest block 0.27 s, and about 4 MB of tables each. That is inside the 30 s limit even on a much slower machine. Not measured on Cloudflare.
- **Money.** The author's 250 rows, 316 messages, 100 alarms and 7.5 minutes a game do come to about $1 for 1,000 games. I checked the sum, not the counts.
- **Who gets in, run through the real Worker:** a player 403 with and without a ticket, and the queue never asked; an admin in; a banned admin gets the ban answer; a block made by the other person is on the ticket; paused 503.
- **Results.** Nothing writes to the database: no coins, XP, rank, quests or history.
- **Typecheck** of every package passes, and the 25 new unit tests pass. I did not run the e2e.

# Second read: the fixes (Dec 23)

Read: only `e5aa97b94..e1b9f8d51` on `claude/autochess-pvp`.

**Verdict: MERGE AFTER FIXES.** One fix, in a test: `packages/server/test/autochess-do.test.ts:106`. All five findings are fixed.

## Fix before merging

**A. "plays a round" fails by chance, about 1 run in 150.** It failed on my first run of this sha. The test rolls real random shops and buys each side's first offer. When both get a bishop and the two stand on the same color of square, the fight is a draw with no moves, and line 106 expects at least one. I counted 26 such starts in 4,000. The game is right; the test isn't. It was there at `e5aa97b94` too, and I missed it. Fix: give the test fixed armies or fixed rolls.

## Follow-up (one line now, the rest with the screens)

**B. A player can be called idle while tapping, or while saving gold, and gets no warning.**
- Only a tap that is accepted counts (`autochess-room.ts:357-363`). In a test, a player whose every tap was refused for three rounds lost as `gone`. That is unlikely in real play: each round's first reroll is free and Next round counts. Setting `acted` for any action of the current round, taken or not, closes it.
- Someone who saves gold for three rounds and never presses Next round also loses as `gone`. It costs them HP, but it is a real plan. Nothing in their view says it is coming, and the reason reads as if they had left. Send the count, so the screen can warn them in the third round.

## What I looked hard at

- **Reconnecting or slow:** the count is by round and is kept in the game's record. One accepted tap in any of the three rounds clears it. A drop is still judged by its own 60 s.
- **Nothing left to buy or move:** can't happen for a whole round. The board starts empty each round, income is at least 10 gold, a pawn costs 1 and the first reroll is free.
- **Idling or stalling for a win or a tie:** idling alone never wins, since the other side wins or, if both idle, nobody does. A tie by rounds needs 25 rounds with level HP. One player can't force that: a bare king loses to any army that can win, and a lost round costs at least its own number in HP. Two players who agree to draw can reach round 25, for nothing.
- **The end by rounds:** the server decides it once and each view is turned from that. Rebuilding the room from its stored record at every step gave the same ends: a tie at level HP, the right winner at 20 to 21, and idle after round 3.
- **Length:** 25 rounds took 36 minutes with 40 s fights. By the settings the longest is about an hour, well inside the queue's 3 hours, so the second game from finding 1 can't happen.
- **Error logs:** the new `record` getter gives `guardEntries` the game's code and nothing else is logged from it. The code is no way in: the socket checks the account.

## The five findings

1. **Every game ends:** yes, by idling or by round 25. One narrow gap is left: a fight that failed to compute every time would be retried every 15 s for as long as both stay connected. I know of no position that does this.
2. **Who gets in:** tested through the whole Worker.
3. **Buy XP:** sent twice, it buys once. Two quick taps meant as two buys also buy once until the first answer arrives, so the screen should update its own level and XP at once, or hold the button.
4. **The three guards:** tested.
5. **The cash-in's pause:** counted, from the one setting the bot game's screen now reads too.

I broke 12 guards one at a time: the admin gate, pause, blocks, ban, Cancel, chat ban, late reveals, move-step moves, Buy XP, the idle count, the last round and the cash-in pause. The new tests caught all 12.

Typecheck passes for core, chess, server and app, the packages with changed code. The Auto Chess and kill switch tests pass but for A. I did not run the e2e.

# Third read: A and B (Dec 23)

Read: only `e1b9f8d51..28d30fd5d` on `claude/autochess-pvp`.

**Verdict: MERGE**, once CI is green. Nothing to fix.

- **A, the test that failed by chance:** the object's tests now roll the same every run. Its file passed all 6 runs in a row, and the same rolls mean the same result each time. The browser spec now also reads a fight from the result, which covers a round that is a draw at once.
- **B, the idle count:** any message for the current round counts, refused or not.
- **Can `here` be sent without limit?** The socket's own limit applies (20 a second). 500 in one round stored the game once, moved no alarm and sent neither player anything.
- **Can it hurt the other player?** No. It never moves a step's clock. With one side sending only `here` and the other playing, rounds were no longer than with a silent player (67 s against 71 s), and the one playing won on HP in round 7. The one cost is that the game runs to 0 HP instead of ending after round 3. Without the other's Next round, a result shows for its full 12 s.
- **Does `you.idle` leak?** No. It is only in that player's own view, and the other player is sent no message when it changes.
- **Past and future rounds:** still ignored. Rounds 0, 2, -1, 1.5, "1", null, missing and NaN in round 1 counted for nothing. After the game is over nothing counts.

I broke four things one at a time (the round check, refused taps counting, `here` being accepted, `idle` staying private) and the new tests caught all four. The Auto Chess and kill switch tests pass (52), and typecheck passes for core, chess, server, app and the e2e. I did not run the e2e.

**For the screens' PR:** a `here` that arrives just after a round turns is answered with `no: true` and doesn't count for the new round. So the app should show nothing for that answer, and send `here` again on the next tap in the new round.
