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
