# The Weekly Cup: a weekly scheduled tournament (design, Dec 3, 2026)

**Status:** approved by Eric on Dec 3 (02:15 UTC) with his answers below, and built (Phase 2, the full lane). How it works now:
[docs/areas/events.md](../areas/events.md); the build's own calls: [docs/decisions/2026-12-03-weekly-cup-build.md](../decisions/2026-12-03-weekly-cup-build.md).
The Phase 1 stills are on branch `stills/weekly-tournament`. This note keeps the design as proposed; where Eric's answers differ, they
win: 7 rounds of Blitz 3+2, never rated; the 8-place table with paid places scaling with turnout (one per 4 checked in, 1st always);
the chest is one random ride the winner doesn't own (normal colors, never tradeable, one per account ever); the US and Canada only.

Eric, Dec 3, word for word: "a weekly scheduled tournament, same way chess.com does where it's just a certain number of rounds, fast
games. Sign up via a popup maybe? With a running countdown of when it starts, we're sort of low on space on phone so I think we need to
scrunch boss and auto chess and put a reserved button to the far right, in this case will be Events. Shows the current and upcoming
events. Then another registration page which shows who is in, you can reg here or unreg. Signup is free, top 8 paid out in coins, first
is a lot, like $200 worth, plus an additional secret tournament winner crate (limit one per account) contains all riders and nothing
else. Games still earn xp and coins. Games here are always shown on the 'games being played' main screen with the final game always
showcased there. I'm sure I'm missing some stuff so lmk."

His earlier note (Oct 30, [2026-10-30-colosseum-look.md](../decisions/2026-10-30-colosseum-look.md)) wanted a weekly tournament held
in the Colosseum and watched from its stands. This design starts with the event itself and its screens; putting its featured game on
the Colosseum's floor is a later step (below, "Later").

## What Eric decides (each with the recommendation)

1. **Rated or not.** Recommended: **not rated.** The games don't move anyone's 1 v 1 rank. The event has one fixed time control,
   forfeits and byes that ranked has no rules for, and nobody should skip it to protect their rank. Fair play still checks every game.
2. **When.** Recommended: **Saturdays at 2:00 PM New York time** (11 AM Pacific, 7 PM London), following New York's daylight saving.
   Everyone sees it in their own time zone.
3. **The format.** Recommended: **7 rounds of Blitz 3+2, Swiss**, about 80 to 90 minutes in all.
4. **The prize table.** Recommended (coins): 1st **24,000** and the secret chest, 2nd 12,000, 3rd 6,000, 4th 4,000, 5th 3,000, 6th
   2,000, 7th 1,500, 8th 1,000 (53,500 a week). Why 24,000: "$200 worth" at the coin packs' real prices is four of the $49.99 pack,
   6,000 coins each (Eric's own rate of 100 coins a dollar would make it 20,000).
5. **Paid places when few play.** Recommended: **one paid place for every 4 players who check in, up to 8** (8 players pay the top 2,
   16 the top 4, 32 or more the top 8). With 9 players and 8 prizes nearly everyone is paid, which invites people to farm it with
   friends. 1st always gets the full prize.
6. **What the secret chest holds.** Read as: **one of every ride at once**, in a **Champion colorway** nobody else can get (gold and
   black trim, as the Welcome Crate's HunChess rides are made), never tradeable. Its contents stay secret until it's opened; the
   pop-up and the prize lists show a dark chest with a "?" on its lock. If Eric meant "one ride, picked at random from all the rides", the rest of this
   design doesn't change.
7. **A second win** (the chest is one per account, ever). Recommended: **the coins as usual, the profile's Weekly Cup trophy count
   goes up, and any ride added to the game since their chest, in the Champion colorway**, so a repeat champion always has them all.
8. **"The 'games being played' main screen".** Read as **the computer home's live window** (the featured real match above RANKED):
   while the event runs it always features the event's board 1, and in the last round board 1 is the final game. A phone has no live
   window (computer only since Oct 12), so on a phone the Events card says LIVE and its page lists every game with Watch. If Eric
   meant something else (the Colosseum's floor, or a new list of live games), say which.
9. **Where it's open.** Recommended: **the US and Canada**, the same countries where coin packs are sold. Players elsewhere can watch
   and see the standings; the Register button is greyed with "The Weekly Cup is open to players in the US and Canada for now."
10. **Counting players on screen.** `PLAYER_COUNTS.show` (off since Nov 29) hides how many people play. A list of who's in shows the
    count anyway. Recommended: show the list (Eric asked for it), and leave the numbers ("Who's in · 48") to `PLAYER_COUNTS.show`.

## Home: the reserved Events card (stills 01, 10, 15, 18)

- The Other modes row becomes three equal cards: **Boss Battle, Auto chess, Events** (Events at the far right). The row keeps its box:
  the same place and height at every width (measured: PLAY, Chess Town, the row and the hero card are the same to the pixel at
  390 × 844, 360 × 640, 320 × 568, 1440 × 900 and 1280 × 720, in every state of the Events card).
- **Scrunched:** each card is its picture over its name. The short lines ("Any boss, up to 3", "Build an army") go, since a third of
  a 320 px phone (89 px) can't hold them.
- **Events' chip** sits where the other two have their picture, the same height, so the three names line up:
  - before it starts: the medal and the time left, "2d 14h", then "14h 05m", then "42:15" under an hour;
  - signed up: a green ✓ before the time;
  - the 15 minutes before the start, signed up and not checked in: a gold **Check in** that pulses gently (still under reduced motion);
  - while it runs: a red **● LIVE**;
  - nothing scheduled (a cancelled week): the medal alone.
  The chip has a fixed minimum width, so nothing around it moves as its words change.
- A tap opens the pop-up (below). The card stays tappable while you search for a match (the row's other two grey as today): it's
  browsing, like the top bar.
- **A computer** gets the same row. Recommended also: an **Events** item in the side menu under Ladder (the medal icon), since a
  computer moves between pages from there.

## The pop-up (stills 02, 09, 11, 16, 19, 20, 21)

Eric, Dec 3 (through the director), word for word: "it's just once per week, nice good eye popping like the quests, a sign up option
which takes you to the page, a countdown timer in milliseconds even, days hours etc, and the top prize showing a pile of gold and the
secret chest, with another button to view all payouts."

- **The look:** the Quests card's frame (the gold-framed card over home, the crest, the black title banner), titled "Weekly Cup", the
  start in your own time in the gold pill under it ("Sat, Dec 5 · 1:00 PM CST").
- **The countdown to the millisecond:** "Starts in" over five tiles, DAYS, HRS, MIN, SEC and MS (the milliseconds in gold). Only the
  tiles' digits change, written straight into them about 30 times a second, never a redraw of the card, so it costs a phone next to
  nothing and moves nothing (each tile has its width from the first frame). Under reduced motion the milliseconds stand still and the
  rest tick once a second.
- **The top prize:** "1st place wins", a pile of gold (the game's own coin, heaped), "24,000 coins", a "+", and the **secret chest** (a
  dark chest with gold bands and a "?" on its lock, a faint glow: nothing of what's inside shows). "The top 8 all win coins. Entry is
  free." The mockup's pile and chest are drawn in code; Phase 2's chest is a drawing from the art runner, like the other crates.
- **Two buttons, side by side:** **Sign up** (gold) opens the event's page, where you sign up and see who's in (signed up already: "✓
  You're in", which opens the same page; while it runs: **Watch games**). **View all payouts** shows the 8 places in the card's middle
  (1st with the coins and the chest, then 2nd to 8th, and "Paid once the top games are checked for fair play"); the button then reads
  **Back**. Both views share one box, so the card keeps its size and the buttons their place.
- **The foot:** next week's date and **Past winners ›**.
- ×, Escape or a tap outside close it.

**When it opens by itself: once a week.**
- On a signed-in account's **first home visit of the event's week**: the week starts when last week's event ends (sign-up opens then)
  and runs until this one ends. It's remembered per account on the device (`hunchess.events.seen` = the event's id), and the week counts
  as seen only once it has shown (as the quests' day does).
- **Never over** the walkthrough, the queue or search, a match, or another notice (the Welcome Crate's, chat's): it stays due for the next
  home visit. When the daily quests would open by themselves on the same visit, the Weekly Cup goes first and the quests wait for the
  next home visit (the quests' own "never over another notice" rule).
- **Not by itself** for a guest (they open it from the Events card), for someone already signed up for that week, or while Events are
  paused. During the event it opens in its live form if that's your first visit of the week.
- **Home's Events card opens it any time**, any number of times.

## The event's page (stills 03 to 08, 12 to 14, 17)

One page from sign-up to payout (`/events/weekly`). On a phone one column that scrolls; on a computer, in the frame's center, the event
on the left and the players on the right.
- **Before it starts:** the start in your time, the big countdown, **Register** (free, unregister any time before the start; once in:
  "✓ You're in · Unregister"), the prize table (1st on its own line with the coins and the chest, 2nd and 3rd, then 4th to 8th), **How it works** in
  plain words, and **Who's in**: every registered player, their pawn, name and rank, you marked.
- **Check-in** (the 15 minutes before): the button becomes **Check in**. Only checked-in players are paired in round 1.
- **While it runs:** LIVE, "Round 4 of 7", and your status: "Board 18 · You play Black against DrawishDan" with **Play your game**, or
  "You won round 4. Round 5 starts when the last game ends, about 3 min." with the next round's wait, and **Withdraw from the event**.
  Then the **standings** (place, player, points, each round's W/D/L) and the round's **games** (board, both players and their points,
  the result or **Watch**). A phone shows these as two tabs of one box; a computer shows both at once. Your own row is pinned at the
  foot of the standings, as on the ladder.
- **Your game is ready** pulls you in wherever you are in the app, as a found 1 v 1 does today (a sound, a buzz, the game opens).
- **In the game:** the 1 v 1 screen as it is. The strip says "Weekly Cup · Round 4 · Board 18" where it says "1 v 1 · Blitz 3+2", and
  there's no time-control vote. Its end page shows XP and coins as every game's does, and **Back to the event** with the next round's
  countdown in place of Play again.
- **The end:** the podium (the top 3 pawns on gold, silver and bronze steps), "You finished 21st with 4 of 7.", the prize table with
  the winners' names and each payout's state (**Checking**, then **Paid**), the final standings, and "Prizes are paid once the top
  games are checked for fair play, usually within a day."
- **The winner's moment:** once paid, the winner's next home visit shows "You won the Weekly Cup!" with **Go to inventory**, where the
  secret chest waits in the inventory's Crates tab (opened with the usual strip; its rides revealed one after another).

The rules as the page says them (written to `docs/rules/writing.md`):
- Seven rounds of Blitz, 3 minutes each with 2 seconds added every move. Each round pairs you with someone on the same score, and never
  the same person twice.
- A win is 1 point and a draw is ½. Players on the same points are split by how strong their opponents' scores were.
- Check in during the 15 minutes before it starts, or you won't be paired in round 1. You can still join until round 3 begins.
- If you don't move in your first 30 seconds or don't show up, you lose that game and sit out until you tap I'm back.
- Your games earn XP and coins as usual. They don't change your rank.
- The top 8 win coins, and 1st also wins a secret chest. Prizes are paid once the top games are checked for fair play, usually within a
  day.
- Entry is free, and each person plays on one account.

## The format, in full

- **Swiss, 7 rounds, Blitz 3+2** (the 1 v 1's own Blitz). Rounds grow with the field so one player can still come out on top: 8 rounds
  from 129 checked-in players, 9 from 257 (set at the start, shown on the page).
- **Pairing:** FIDE's Dutch system, simplified: round 1 by seed (the 1 v 1 hidden rating), top half against bottom half; later rounds
  within each score group, top half against bottom half, floaters moving down a group; never a rematch; colors balanced (never three
  of one color in a row, never a difference of more than two). A pure module in core (`swiss.ts`), unit-tested and run through a
  simulation (how often the strongest players finish on top, how many ties reach the tiebreaks).
- **Between rounds:** the next round is paired 60 seconds after the last game of the round ends. No cap on a game's length (3+2 games
  rarely pass 15 minutes).
- **Byes:** with an odd number, the lowest-placed player in the lowest score group who hasn't had one sits out for 1 point. At most one
  each. No XP or coins (no game was played).
- **Late join:** until round 3 is paired. Missed rounds count 0.
- **No-shows:** each side must move within 30 seconds of its first turn, or loses the game (a forfeit: the opponent's win counts 1
  point, no XP or coins for anyone since no game was played). Both missing: both lose. The player who missed is paused: not paired
  again until they tap **I'm back** (any time before the next round is paired).
- **Disconnects:** as in 1 v 1. Your clock keeps running; a reload or another device puts you straight back in the same game.
- **Withdrawing:** any time, from the page. You stay in the standings with your points, and every round left counts 0, so leaving is
  never better than playing on. It's final for that event.
- **Draws by agreement:** not before move 30 (stops two players agreeing a quick draw to share points).
- **Tiebreaks:** Buchholz Cut 1 (opponents' scores without the lowest), then Buchholz, then Sonneborn-Berger, then games won over the
  board, then the game between them. Unplayed games count for tiebreaks as FIDE's rules say (a "virtual opponent").
- **Ties for a prize place** after every tiebreak (very rare): the coins of the tied places are added and split evenly, rounded up to a
  whole coin. Tied for 1st: each gets a chest (or a second win's prize).
- **Entrants:** at least 8 checked in, or the event is called off ("Not enough players checked in this week. See you next Saturday.");
  nobody loses anything. At most 512 (a setting; ops can raise it).
- **Ranked's leave rules don't apply** (no RP to take, and the event has its own forfeits). No residents or bots ever play in it.

## Eligibility and one entry per person

- **Signed-in accounts only** (13 and over, as every account). A guest sees everything with Register greyed: "Make a free account to
  enter."
- **Account at least 7 days old and 10 rated 1 v 1 games played** (out of Rank Protection's "new account"). This stops fresh alt
  accounts, and gives fair play a 1 v 1 history to read each player's event games against. The button says what's missing: "Play 10
  ranked 1 v 1 games to enter (4 of 10)."
- **Not banned, and not in fair play's pool, a review or a live identity link.** Their button is greyed with the same line as anyone
  ineligible for a reason we don't name: "You can't enter this event right now." (No tell for a pooled player, as fair play requires.)
- **One entry per person:** an account can't register from a device (fair play's hashed device cookie) that another registered account
  has played from in the last 30 days: "Another account on this device is already in this event." Families sharing one phone lose out;
  that's the cost of keeping prizes honest. At payout a person also sees any identity links between prize winners and between a
  winner and their opponents.

## Fair play before any prize

- Every event game goes through the 1 v 1 AntiCheat as any 1 v 1 game (devices' numbers, our program, the human-move check).
- At the end, **every game of the top 12** (8 and a buffer) goes to the deep check at tier 0 (about 2.5 minutes a side on the
  residents' host: 84 sides is about 3.5 hours on one vCPU, under a dollar).
- **Prizes are held** ("Checking") until those are read. Then:
  - a prize winner at watch or above, linked, or reported during the event, goes to a person;
  - **1st is always seen by a person** before the chest goes out;
  - the rest are paid when their checks come back clean.
  Target: paid within 24 hours, never later than 72 (the page says so).
- **What the person sees** (`/admin/events`, the payouts queue): each winner's event games with the deep check's read, their AntiCheat
  level, reports, and identity links among the top 12 and their opponents. Buttons: **Pay**, **Hold** (more checks), **Disqualify**
  (opens fair play's ban flow).
- **A disqualified player** is struck from the standings; their games count as forfeit wins for their opponents; the standings and
  tiebreaks are worked out again; the prizes move down; anyone newly in the top 12 is checked the same way. A ban found after the
  payout takes back what's left of that player's prize through the ledger and doesn't re-pay anyone (the rules say so).

## Prizes, coins and the chest

- **Coins** go in through the ledger (reason `event`, keyed by the event and place, so a retry pays once) as **earned coins**: never
  refundable, outside the play-coin caps. A player is told on their next home visit ("You won 6,000 coins in the Weekly Cup").
- **The secret chest** ("Champion's Chest", its own art: dark, gold-banded, a "?" on the lock) is an `items`-style grant, one per account ever (a unique
  key, as the Welcome Crate's), never tradeable, opened from Crates. Its rides are made like the HunChess rides (`HUNCHESS_RIDES`: each
  ride's drawing recolored), in the Champion colorway, each labeled "Weekly Cup champion".
- **Games still earn XP and coins** exactly as any counted 1 v 1 game does (`PLAY_COINS`, the win and draw bonuses, the day's caps,
  quests). A forfeit or a bye earns nothing.
- **The money side:** coins and items have no cash value and can't be exchanged for money or sent to anyone (the Terms). We never show
  a prize's dollar value to players. The economy takes in 53,500 coins a week; one player's most from play is 4,200 a week.

## History

- **Past winners** (from the pop-up): each past event's date, its top 8 and their prizes, and its final game to replay (the move list
  we already keep for 1 v 1).
- **The profile:** a Weekly Cup line in the 1 V 1 section ("Weekly Cup: 2 wins · best 1st"), and on the public profile.
- Standings and pairings of past events are public, like the ladder (names and looks only).

## Reminders

- **In the app:** home's note slot (the pop-up note that pushes nothing) 1 hour before ("The Weekly Cup starts at 1:00 PM. Check-in
  opens at 12:45.") and when check-in opens; the Events chip does the rest.
- **By email:** 1 hour before, only to registered players who said yes to updates (`users.email_updates`).
- No phone push notifications (we have none yet). If they come later, this is their first use.

## Admin controls (`/admin/events`)

- The schedule from the settings; any week can be **cancelled** (a reason players see, e.g. "No Weekly Cup this week: holiday
  weekend.") or **moved** (registrations kept, everyone told on home).
- **The prize table** comes from the settings; one event's can be changed before it starts (a special week).
- **Pause pairing** between rounds (an outage), **end early** (no prizes, everyone told), and the **payouts queue** above.
- Every admin action is recorded (who, when, what).
- **A kill switch**, `PAUSE_EVENTS` (ops.md, "Kill switches"): registration closes and the card greys with "Events are resting for a
  bit. Back soon."; a running event finishes.

## If the server restarts mid-event

- The event lives in its own Durable Object (one per event) whose state is in its storage and mirrored to D1 after every change; every
  deadline is a time, not a timer, and its alarm is set again on every wake. A deploy or an eviction picks up where it left off.
- Each game is an ordinary 1 v 1 game object, which already survives deploys (a deploy isn't leaving). It reports its result to the
  event with the event, round and board as the key, so a result sent twice counts once, and the event asks a game that hasn't reported
  by its expected end.
- An outage long enough to flag players (over 2 minutes with games running): an admin can **void the round's unfinished games**
  (replayed with the same pairings) or let them stand. Recommended default: replay.

## Time zones and regions

- The schedule is stored as a weekday, a time and a zone (`America/New_York`); the server works out each start in UTC with `Intl`.
  Every screen shows it in the device's own time zone with its short name ("1:00 PM CST").
- Registration checks the country (`request.cf.country`) against the allowed list (US and CA), as coin packs do. Unknown: not allowed.

## The legal call

Recorded in [2026-12-03-weekly-cup-legal.md](../decisions/2026-12-03-weekly-cup-legal.md), under the standing rule that legal calls
are ours: a free-entry contest decided by skill is not gambling or a lottery (no payment and no chance); the prizes are in-game coins
and items with no cash value; the Weekly Cup's official rules go in the Handbook and the Terms.

## How Phase 2 is built (after the OK)

Full lane: an independent review, the `full-e2e` label.
- **Settings:** one block, `WEEKLY_CUP` in `settings.ts` (the schedule and zone, rounds and the field sizes that add rounds, the
  control, check-in, late join, first-move seconds, the break, entrants min and max, eligibility, the prize table and paid places,
  the chest, the countries, the payout's hold).
- **Core:** `swiss.ts` (pairing, byes, colors, tiebreaks, prize splits), pure and unit-tested; a sim script for the format.
- **D1:** `events` (one row a week: start, status, its prize table), `event_entries` (registered, checked in, paused, withdrawn, seed,
  device hash), `event_games` (round, board, players, the game's code, result and how), `event_payouts` (place, coins, chest, state,
  who decided, the ledger op); the champion chest's row. Additive only.
- **Server:** an `EventRoom` Durable Object (the duel room's pattern: a pure `event-room.ts`, the object `event-do.ts`), made a week
  ahead by the 15-minute cron; it pairs, opens each game as a `DuelGame` with the event's options (fixed control, no vote, the
  first-move forfeit, no ranked recording, the event as its reporter), and pays through the ledger after fair play's checks.
- **Protocol:** `GET /api/events` (the pop-up), `GET /api/events/:id` (the page), `POST …/register`, `unregister`, `checkin`,
  `back`, `withdraw`; the live line carries the chip's state and "your game is ready" (already polled everywhere).
- **App:** the row and chip, the pop-up, the page, the game strip and end page's Back to the event, the live window's event board,
  past winners, the profile line, the admin page.
- **Tests:** core unit tests (pairing, byes, tiebreaks, splits), server tests (registration rules, forfeits, restarts, payouts paid
  once), an e2e of a small event on test accounts (registration, check-in, a round, a forfeit, the end and a payout), and home's
  layout checks for the new row (phone and computer).
- **A test event before players:** admins and test accounts on a test switch, with bots allowed to fill seats and no prizes.

## Tests this changes on home (for Phase 2's PR)

`e2e/home-layout.spec.ts`, `e2e/home-ranked.spec.ts`, `e2e/search-home.spec.ts` and `e2e/boss-select.spec.ts` look at the Other modes
row or its lines ("Any boss, up to 3", "Build an army"). None of their checks guards one of Eric's standing rules in
`docs/rules/eric.md`; home's guard ("home never moves") must keep passing unchanged.

## Later

- The featured game on the Colosseum's giant board, watched from the stands (Eric's Oct 30 idea).
- More events in the same pop-up (a monthly Rapid, a Bullet night, a boss event), each a row with its own countdown.
- A trophy item for winners, worn on the profile.
