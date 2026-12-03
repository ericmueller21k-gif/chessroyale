# Weekly Cup audit fixes (Fable round 2, Dec 3): review/fable-events

Effort xhigh (money, prizes, the server). Full lane (money). Branch `claude/events-audit-fixes` from main. Read the review
(`git show origin/review/fable-events:review.md`) and its probes (three failing server tests, two pairing scripts): each becomes a test.

## The director's calls
1. **Look, then pay (the review's first change):** no place is paid until a person signs off the whole event, all places at once, on one
   admin page showing the field's size, games played against forfeits, game lengths, and devices and addresses shared among the paid
   places. A place needs at least one finished, played game and more than 0 points. The cron no longer pays 2nd to 8th on its own.
   Remove the top-up code this makes unneeded. Alert (alerts.ts) when an event waits for sign-off (and when the clock's step fails
   twice). The page's promise becomes true: say "within 72 hours" only if that's what the process gives (Eric signs off; say what's true).
2. **A Cup game never kills a ranked game, and the reverse** (issue 2): the app's guard and a server check refusing a ranked queue while
   the entrant's Cup game is open.
3. **Pairing can't freeze** (issue 3): bound the whole round's search, not per try; a greedy fallback pairing past the bound; the
   511-player probe as a test under a time limit.
4. **A locked phone** (issue 4): rounds start at a time shown in advance (pair, then start the clocks a fixed wait later; settings), long
   enough for a hidden tab's poll; say the time on screen.
5. **A disqualified winner** (issue 5): never listed as a winner or "Paid" once struck; admins can undo a disqualification. A fair-play
   ban disqualifies from an open event.
6. **A stuck board** (issue 6): a game object's error counts like no answer toward the double forfeit; admins can set a board's result
   and remove a player mid-event.
7. **Load** (issue 7): `GET /api/events` stops writing (`ensureEvents` only in the cron) and reads less; measure the queries per call.
8. **Promises:** the rules state the 8-player minimum, the early end, cancel or end early on a running event, and that prize tables
   don't drop after sign-ups open (and make that true); round 1's boards not in hidden-rating order; the Handbook's draw line says
   what's true. docs/rules/writing.md for every line.
Leave the pairing's look-ahead in place unless removing it is the simplest fix for 3 (say which).

Push at each step; `notes/pr-body-events-audit.md` on claude/director-notes; report in 5 lines. Commits end only with a
`Claude-Session:` line (no Co-Authored-By).
