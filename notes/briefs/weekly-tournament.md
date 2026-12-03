# Weekly scheduled tournament (Events). Opus, xhigh (stored data, coin prizes, scheduling, fair play). Design + mockups first

Eric, Dec 3 01:20 UTC, word for word: "a weekly scheduled tournament, same way chess.com does where it's just a certain number of
rounds, fast games. Sign up via a popup maybe? With a running countdown of when it starts, we're sort of low on space on phone so I think
we need to scrunch boss and auto chess and put a reserved button to the far right, in this case will be Events. Shows the current and
upcoming events. Then another registration page which shows who is in, you can reg here or unreg. Signup is free, top 8 paid out in coins,
first is a lot, like $200 worth, plus an additional secret tournament winner crate (limit one per account) contains all riders and
nothing else. Games still earn xp and coins. Games here are always shown on the 'games being played' main screen with the final game
always showcased there. I'm sure I'm missing some stuff so lmk."

Read CLAUDE.md, docs/rules/eric.md (nothing hidden, nothing shifts; mockup first), docs/rules/writing.md, the area pages: front door
(home, its mode buttons and "games being played"), ranked (1 v 1, ratings, matchmaking), the shop/crates/coins and payments pages (coin
values, crate odds rules, riders), fair play (AntiCheat: prizes must not go to cheaters), accounts. Look at what exists before designing.

**Phase 1 (then stop and report):** a design note `docs/ideas/weekly-tournament.md` + mockups on `stills/weekly-tournament`:
- Format: a Swiss tournament of 1 v 1 chess (propose rounds, time control, pairing, byes, tiebreaks), rated or not, start day/time
  (weekly; show it in the player's own time), late join, no-shows, disconnects, withdrawing mid-event, minimum/maximum entrants.
- The home change: Boss and Auto Chess narrower, a reserved Events button at the far right (phone and computer mockups; nothing shifts
  when an event is live; the countdown on it).
- Events pop-up (current + upcoming, countdown), the registration page (who's in, register / unregister, rules in plain words),
  live standings and pairings, the end screen and payouts, the "games being played" showcase (every tournament game shown; the final
  game featured).
- Prizes: top 8 in coins, 1st "like $200 worth" (convert with the coin packs' real price; propose the 8-place table); the secret winner
  crate (all riders, nothing else, one per account ever: what a second win gets instead); games still earn XP and coins as usual.
- What Eric may be missing (list each with your recommended answer): eligibility (accounts only; a minimum account age / games played
  to stop alt farming; one entry per person via the identity links fair play keeps), fair play before payout (hold prizes until the
  games are checked; what a person reviews), ties for prize places, the prize as a free-entry skill contest (legal note: no entry fee,
  so not gambling; record the call per the legal rule), reminders before start, history of past events and winners, admin controls
  (cancel, reschedule, prize table in settings), what happens if the server restarts mid-event, timezone, region.
Push the note and mockups; four-line report to the director. **Don't build until the director sends Eric's OK.**
**Phase 2 (after the OK):** build on `claude/weekly-tournament`; this is full lane (stored data, coins, fair play): D1 migration,
server (a Durable Object or the lobby's pattern), protocol, app screens, settings in one block, tests, an independent review later.
Commits end only with `Claude-Session: <your session URL>`. American English.
