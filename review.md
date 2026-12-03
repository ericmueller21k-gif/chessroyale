# Events (the Weekly Cup): a fresh-eyes review

Main at `0a076cac`, Dec 3, 2026. Read: the area pages, `events.ts`, `event-do.ts`, `events-api.ts`, `events-cron.ts`, core's
`weekly-cup.ts`, the game object's event paths, the prize hold, the app's store and pull, the Handbook and legal text. The money path
itself is sound: every payout is one guarded ledger op, and I found no way to pay a prize twice. The problems are around it.

Probes are in `probes/`. The three server tests fail on main (copy the file to `packages/server/test/` and run it with vitest). The
pairing scripts run from the repo root with `npx tsx`. Items marked *read* were found by reading and not run.

## 1. The gaping issues, worst first

1. **Accounts that never play are paid, with nobody asked.** Eight check-ins start an event and pay 2 places. `prizesFor`
   (`weekly-cup.ts:471`) has no floor (a game played, a point scored), `eventDeepCheck` answers "read" when there are no games
   (`fairplay-duel.ts:1452`), and only 1st goes to a person (`events.ts:477`). Probe 1: one account turns up, seven never connect, the
   event ends after round 1 and the cron pays the seven 12,005 coins between them. The one-entry-per-device rule is a random id in a
   cookie (`fairplay-schema.ts:75`, `fairplay.ts:331`), so a second browser profile is a second device. One person with 8 week-old
   accounts takes 36,000 coins a week (about $300 at pack prices), 12,000 of it with no person's look, and the person who looks at 1st
   sees a link to a fair-play case and nothing about the field.
2. **The pull into a Cup game throws away a ranked game** (*read*). `App.tsx:1060` skips the pull for `match`, `squads` and the same
   game, but not for another 1 v 1, and `joinDuel` (`App.tsx:799`) disposes whatever game is on. A player who starts a ranked game
   while waiting for the next round is pulled out of it mid-game and loses it on the clock. Nothing on the server stops an entrant
   queueing. The reverse also holds: a found ranked game (`App.tsx:871`) replaces a Cup game.
3. **A big odd field can freeze the event.** `probes/pairing-scale.ts`: with 511 players and 10% leaving each round, pairing round 7
   (261 left) took 57 to 60 seconds in 1 of 4 simulated events (0 of about 90 at other sizes and rates). The 200,000-step budget is per
   try, an odd field tries each bye candidate in turn (`weekly-cup.ts:309-325`), and each step filters the whole list. The clock pairs
   inside one alarm with 30 seconds of CPU (no `limits` in `wrangler.jsonc`), and a failed step retries the same pairing every 30
   seconds (`event-do.ts:72-74`). The admin's only way out is End early, which pays no prizes.
4. **A locked phone loses the next game.** A round pairs 1 minute after its slowest board, so there's no time to show. A hidden tab
   asks every 60 seconds (`app/src/events.ts:91`) and the first move is due in 30. There's no push and no sound in the background. An
   honest player who finishes early and locks their phone forfeits and is paused.
5. **A disqualified, paid winner is still shown as the winner.** `strike` leaves a paid row with its old place (`events.ts:636`) and
   Past winners lists every row that isn't void (`events.ts:821`). Probe 2: the cheat is listed 1st in Past winners and "Paid" at 1st
   on the event's page, beside the new 1st. They also keep the coins and the chest (the known follow-up), and Disqualify can't be
   undone: nothing ever sets `struck` back to 0.
6. **One stuck board ends the week for everyone** (*read*). `askGame` swallows a game object's error (`event-do.ts:181-183`), so the
   2-hour double forfeit is reached only when the object answers null. There's no admin action to set a board's result or remove a
   player mid-event.
7. **Load at a full field** (*counted, not measured*). Every entrant asks `GET /api/events` every 4 seconds, about 13 D1 round trips
   each, including a write batch (`ensureEvents`, `events.ts:788`, `events-api.ts:130`) that the cron already does. At 512 entrants
   that's about 1,700 D1 queries a second on the database the games record into.

## 2. Promised, not done

- **"Each person plays on one account"** (Handbook, the page): a cookie decides it.
- **"A player found cheating is disqualified and the places move up"**: only when an admin presses Disqualify on `/admin/events`. A
  fair-play ban doesn't touch the event (probe 3), so a banned player outside the paid places keeps their place and their wins.
- **"Prizes are paid within 72 hours of the end"**: at 72 hours a prize goes to a person; it isn't paid (`events.ts:519-523`). 1st
  always waits for a person, and nothing tells anyone it's waiting (`alerts.ts` has no line for events), so "usually within a day" is
  true only if someone opens the admin page.
- **"We may cancel or move … and we say so before it starts"**: Cancel and End early work on a running event and pay nothing
  (`events-api.ts:206`, `:235`). Set prizes can lower the table after players signed up (`events-api.ts:224`). The rules mention
  neither.
- **The 8-player minimum** and **an event ending early when no pairing is left** aren't in the official rules or the page's rules. A
  player learns of the minimum from the called-off line.
- **"Pulls you in unless you're in another match"** (the area page): a ranked 1 v 1 isn't counted as one (issue 2).
- **"Draws can be offered only from move 30"** reads as a guard against arranged draws. Threefold repetition is automatic
  (`rules.ts:289`), so two players can draw in about nine plies.
- **Hidden ratings**: round 1's boards are in seed order, so the public round 1 list ranks every entrant by hidden rating.

## 3. What doesn't earn its place, and what's missing

Doesn't earn it:
- **The pairing's look-ahead and its five strictness levels** (`canFinish`, two budgets) exist so 8 to 16 players get 7 rounds. A small
  field could play fewer rounds or everyone once. The search is where issue 3 lives.
- **Top-ups after a disqualification** (`…:to<coins>` ops, the `MAX(paid_coins)` upsert in `strike`) are the most intricate money
  code here, and exist only because 2nd to 8th are paid before anyone has looked at 1st.
- **Three ways to be half in** (late join, a missed check-in's Join now, paused and I'm back), a per-event prize table, and
  `ensureEvents` on every read.

Missing:
- A floor for a prize: at least one game actually played, and more than 0 points.
- One page for the person deciding: the field's size, games played against forfeits, and devices and addresses shared among the paid
  places.
- An alert when a prize waits for a person or the clock's step fails twice.
- Admin actions: set a board's result, remove a player mid-event, undo a disqualification, take a prize back.
- A signal that your round started that reaches a locked phone, or round times fixed in advance.
- The server refusing a ranked queue while your Cup game is open.

## 4. The one change I'd make first

Pay nothing until one person has signed off the whole event, all places at once, on a page that shows the facts above; and give no
prize to a player who didn't finish a played game. That closes issue 1, makes the order "look, then pay" true for every prize, and
lets the top-up code go, since nobody is paid before a disqualification can happen. Issue 2 is next: it's a one-line guard in the
app plus a server check, and it's the one a real player hits on the first Saturday.
