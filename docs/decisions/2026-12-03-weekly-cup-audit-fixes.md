# The Weekly Cup audit's fixes: look, then pay (Dec 3, 2026)

The second review of the Weekly Cup (`review.md` on branch `review/fable-events`) found seven issues and a set of promises the event didn't
keep. The director's calls are in the brief (`notes/briefs/events-audit-fixes.md` on `claude/director-notes`). These are the calls made
building them, with the reasons. The area page is [events.md](../areas/events.md).

## 1. Look, then pay

- **The cron pays nothing.** It runs fair play's checks (`advancePayouts`) and marks each prize `checked`; a person signs the whole event
  off on `/admin/events` and every prize is paid at once (`signOff`). Sign-off is greyed while any prize's checks run (72 hours at most:
  past that the prize is checked with a note). An event with no prizes waits for a sign-off too, so every event has the same end.
  Per-prize Pay and Hold are gone: to keep one player's prize back while the others are paid, disqualify them (Undo if they're cleared),
  or wait to sign off.
- **The floor: a place whose player doesn't meet it isn't paid, and nobody moves up into it.** A prize needs one finished game played over
  the board (not a bye, a forfeit or a person's result) and more than 0 points. Moving the others up would reward the next account in a
  field of socks; a person can still disqualify a player, which does move everyone up. In a real 7-round event nearly every player has a
  played game, so the floor only touches no-shows.
- **Prizes are final once paid.** The top-up code is gone (`…:to<coins>` ops, the `MAX(paid_coins)` upsert): before the sign-off a
  disqualification simply works the prizes out again, since nothing is paid yet. After it, a disqualification moves the places up for the
  record and each paid prize's place follows its player, but nobody is paid more, and the struck player's paid prize goes void (never
  shown, the coins staying with them until the take-back follow-up). The review's probe 2 expected the moved-up 2nd at 1st: they are,
  with the 12,000 they were paid. If a late disqualification should pay the difference, that's a new sign-off of the differences, not
  the old automatic top-up.
- **An undone disqualification sends that prize back through the checks once** (the cron's next run), so a sign-off never pays a row
  the checks haven't marked since it changed. A player disqualified before the sign-off and cleared after it is owed their place's prize:
  it gets the checks and a sign-off of its own (the event goes back to waiting for one), and the prizes already paid stay as paid, so a
  wrongful disqualification costs us coins rather than the player.
- **No network addresses.** The brief asked for devices and addresses shared among the paid places. The privacy page promises "We use your
  IP address only for a moment, to limit abuse, and never store it", so the sign-off card shows fair play's devices (shared with other
  paid places, and how many other entrants) and the account's age and rated games. Keeping a scrambled address per entry would mean
  changing the privacy page first: a one-line call for Eric if he wants it.
- **What's promised:** the official rules no longer give a time a person's sign-off can't keep. They say prizes are paid once the checks
  are done and a person has reviewed the results, and that the checks take up to 72 hours (the old "within 72 hours of the end" and
  "usually within a day" are gone). If Eric wants a deadline in the rules, it should be one he'll keep, such as 7 days.
- **Alerts:** a clock that fails its step twice in a row writes a line to `event_log` (by "clock"), and the next alerts check pages
  (players may be stuck between rounds). An event waiting for sign-off gets one quiet note, and a line in each morning digest until it's
  signed off. A page for the sign-off would ping for something that isn't urgent.

## 2. A Cup game never ends a ranked game, and the reverse

- **The server refuses a ranked search while you play in a running Cup:** your game this round still on, or more rounds to pair. The
  brief said "while the Cup game is open"; between rounds the next pairing would pull a player out of a ranked game (or forfeit the Cup
  game), so the refusal covers that gap too. A paused or withdrawn player, or one whose last round's game is over, may play ranked. The
  line says how to play ranked now (withdraw).
- **The app never pulls you out of another 1 v 1 being played** (ranked or a bot's), asks again at each poll so it pulls you in once that
  game is over, and cancels a ranked search as it pulls you in.

## 3. Pairing can't freeze

- **One step budget for the whole round** (every strictness and every bye candidate), 30 million player-looks scaled to the field, then
  a fallback: the first pairing in the Dutch order with no rematch, colors as the pairs' wishes allow. Measured with the review's probe:
  the slowest round 68.8 s before, 155 ms at most after, with the same events ending early as before. A tenth of the budget fell back
  twice as often and broke more colors.
- **The look-ahead stays.** It runs only in fields up to 16, where every round paired in 2 ms or less; the slowness was the per-try budget
  in big odd fields. Removing it wasn't the simplest fix.

## 4. A locked phone

- **A round starts on the first whole minute at least 90 s after it's paired** (`roundStartSeconds`). A whole minute is a time a person
  can remember ("Round 3 starts at 2:47 PM"), and 90 s is longer than a hidden tab's 60 s ask. The next round starts about 3 minutes
  after the last game of a round, and the waiting line says so. Round 1 pairs at the event's start, so a late check-in still counts.
- **The start is its own column** (`events.round_starts_at`, additive like the Cup's other added column), because `round_at` is the
  pairing's claim: two steps at once compute the same whole minute.
- **A test server starts rounds 2 s after pairing**, so the e2e plays at once; the clock's unit tests check the real start.

## 5, 6. Disqualification and a stuck board

- **A ban disqualifies from an open event** (running, or over and not signed off). A lifted ban doesn't undo it on its own: the event may
  have moved on, and the events page's Undo is one tap.
- **A person's board result counts as decided without a game** (a forfeit for the tiebreaks and the floor): it isn't a game we saw
  played. **Removing a player** withdraws them and loses their game now by forfeit, so the round isn't held up; the game object isn't
  stopped (its late report is ignored).

## 7. Load

- **`GET /api/events` writes nothing and reads at most 4 times for an entrant mid-event** (the events with their counts, your entries,
  your games with opponents' names, your prize notices with your chest), 1 for a guest; the events part is kept 3 s per instance while one
  runs (20 s otherwise). Measured in a test with a counting database.

## 8. Promises

- **The prize table can only go up once sign-up opens** (`prizeChangeRefusal`), and never changes after the start.
- **Boards go by points, at random among the same points**, and a shared place in the standings is listed by id: board numbers and
  standings never show the hidden ratings. (Pairing itself still uses them, as Swiss does.)
- **The draw line** says draws can be offered from move 30 and that a game can still be drawn sooner by repetition, stalemate or too little
  material. The sign-off card's game lengths show a short draw to the person deciding.

## 9. The review's fixes (`review.md` on `review/events-audit-fixes`)

The independent review said FIX FIRST: a disqualified player could still be paid when a disqualification met a sign-off or another
disqualification (M1), and the sign-off paid what was waiting at the tap rather than what the person saw (S1). The director's calls are in
`notes/briefs/events-review-fixes.md`. The calls made building them:

- **Never pay a struck player, in the statements.** The payment's guard, the reworked prizes' upsert (the INSERT's own SELECT and its
  `DO UPDATE`) and a cleared player's owed prize each refuse a struck player, so a strike that lands at any moment wins.
- **rework's version is a new token column (`events.version`), not `updated_at`.** Two reworks that read the same version would both bump
  it to the same value, so the loser couldn't tell its batch was refused. Each attempt writes its own random token last (the ledger's nonce
  does the same), every statement in the batch needs the version it read, and a miss reads and writes again (5 tries, then an error;
  the strike stands, and the next sign-off works the places out again before it pays). A payment, the sign-off and a reopening replace the token too, since rework works from what they change.
- **A sign-off that finds a struck player's prize that isn't void works the places out again and asks for another look.** That covers the
  moment between a strike and its rework, and a rework that failed, so the event is never stuck behind a refusal.
- **The card's prizes travel in a hidden field** (each checked prize's player, coins and chest). The route always sends it; a sign-off
  pays each prize at the coins and chest on the card. The confirm now counts only the prizes still to pay (a reopened event's card listed
  the paid ones too).
- **The ranked lock starts at check-in** and lasts until 15 minutes after the start for an event still waiting to start, so an event moved
  later after check-in, or a clock that never started it, doesn't hold anyone. A search's later asks check it again and the ticket is
  dropped as a lockout's is, with the same line.
- **`events.signed_off_at`** marks the first sign-off; from then on rework keeps every prize final, also while a cleared player's own
  sign-off is pending, and a cleared player struck again has their unpaid prize voided. An event already `done` counts as signed off.
- **The hold counts from a prize's first ask.** A check that only throws still counts from the end, so a broken check can't hold an event
  forever (its note says the checks failed).
- **`person` prizes become `checked` once, with the new column's migration**, so a person sees them on the card and signs them off.
- **A board with no answer at its check gets one log line, and the alerts page for it,** because its round waits for it. Two hours on
  both players lose it (`no_answer`), and neither is paused, since neither missed a move. The sign-off card counts these boards on their own.
- **A Cup win on a profile needs a prize that isn't void**, so a 1st below the prize floor, or a struck one, shows only as a best place.
