## The Weekly Cup audit's fixes: look, then pay

The second review (`review.md` on branch `review/fable-events`) found seven issues and promises the event didn't keep. This PR builds the
director's eight calls (`notes/briefs/events-audit-fixes.md`). Every call made along the way is in
`docs/decisions/2026-12-03-weekly-cup-audit-fixes.md`, and `docs/areas/events.md`, `fairplay.md` and `ops.md` follow them. The
review's three failing server probes are now tests in `events.test.ts`, and both pairing probes are covered by a timed core test.

**Lane: full** (money: payouts, the ledger ops, a new D1 column). Add the `full-e2e` label.

### What changed

1. **Look, then pay.** The cron runs fair play's checks and pays nothing. A person signs the whole event off on `/admin/events`, and every
   place is paid at once (`signOff`; each prize is its own guarded ledger op, so two sign-offs pay once). The sign-off card shows the
   field's size, games played against forfeits and their lengths in plies, and for each prize: the checks' note, fair play's case or
   link, reports in the event, account age and rated games, their games, and devices shared with other paid places or entrants. Sign off
   is greyed while any checks run. **The floor:** a prize needs one finished game played over the board and more than 0 points; a place
   that fails it isn't paid and nobody moves up into it. The top-up code is gone, and prizes are final once paid. **Alerts:** a page when
   the clock's step fails twice in a row, and a quiet note (plus a digest line) while an event waits for sign-off.
2. **A Cup game never ends a ranked game, and the reverse.** The server refuses a ranked search while you play in a running Cup (your
   game on, or rounds still to pair; 409 with `WEEKLY_CUP_TEXT.inCup`). The app never pulls you out of another 1 v 1 game still being
   played, pulls you in once it's over, and cancels a ranked search as it pulls you in.
3. **Pairing can't freeze.** One step budget for the whole round, scaled to the field, then a fallback (the first pairing in the Dutch
   order with no rematch). The review's probe: the slowest round 68.8 s before, 155 ms at most now, with the same events ending early.
   The look-ahead stays: it only runs up to 16 players, where nothing was slow.
4. **A locked phone.** A round starts on the first whole minute at least 90 s after it's paired (`roundStartSeconds`), longer than a hidden
   tab's 60 s ask. The game shows the versus moment until then, and the page and the game say "Round 3 starts at 2:47 PM." New additive
   column `events.round_starts_at`. A test server starts rounds 2 s after pairing.
5. **A disqualified winner** is never listed as a winner or Paid (Past winners, the page's prizes, the standings). Admins can undo a
   disqualification; a player struck before the sign-off and cleared after it gets their place's prize through the checks and a sign-off
   of its own (the paid prizes stay as paid). A fair-play ban disqualifies from an event running or not yet signed off (`setCase` →
   `disqualifyBanned`). Per-prize Pay and Hold are gone: one sign-off pays the event.
6. **A stuck board.** A game object that only errors counts as no answer toward the 2-hour double forfeit. Admins can set an open board's
   result (counted as decided without a game) and remove a player (their game now lost by forfeit).
7. **Load.** `GET /api/events` writes nothing (`ensureEvents` is the cron's) and reads at most 4 times for an entrant mid-event, 1 for a
   guest (measured in a test with a counting database); the events part is kept 3 s per instance while one runs.
8. **Promises.** The official rules state the 8-player minimum, the early end, the floor, that prizes never go down once sign-up opens
   (now enforced: `prizeChangeRefusal`), payment after the checks and a person's review (no time a sign-off can't keep; the checks take up
   to 72 hours), disqualification before and after payment, and that a running event can be cancelled with no prizes. Boards go by points
   and at random within the same points, so round 1's boards no longer show the hidden ratings, and a shared place in the standings is
   listed by id. The Handbook says draws can be offered from move 30 and that a game can still be drawn sooner.

### What players see

- The event page: "Round 3 starts at 2:47 PM." until the round starts; "Your game starts at 2:47 PM. If you don't move in your first
  30 seconds, you lose it."; the waiting line says the next round starts about 3 minutes after the last game. The game's waiting stage:
  "You play White. Round 3 starts at 2:47 PM."
- The ranked queue while you play in the Cup: "You're playing in the Weekly Cup until it ends. To play ranked now, withdraw on the
  event's page."
- The page's rules, the Handbook's Cup section and its official rules: the new lines above. "Prizes are paid once we've checked the
  results for fair play." replaces "usually within a day" on the page, the pop-up and the end note.
- A disqualified player no longer shows in the prizes or Past winners.

### For Eric (calls he may want to change)

- **No network addresses** on the sign-off card: the privacy page promises we never store your IP address, so it shows fair play's
  devices instead. Keeping a scrambled address per entry means changing the privacy page first.
- **No payout deadline** in the rules, since the sign-off is a person's. If Eric wants one, it should be one he'll keep (such as 7 days).
- **A disqualification after the sign-off pays nobody more** (the director's call to remove the top-ups). The places move up for the
  record; the struck player keeps their coins until the take-back follow-up.

### Checks changed (old → new)

None guards a rule in `docs/rules/eric.md`.
- `packages/app/test/handbook.test.ts`, "the Weekly Cup's official rules": `within 72 hours of the end` → the new claims (minimum, early
  end, floor, prizes never go down, paid after the checks and a person's review with the checks' 72 hours, final once paid, cancel before
  it starts or while it runs, the draw line), and that no "hours of the end" or "within a day" is left.
- `packages/server/test/events.test.ts`: the payout tests rebuilt around the sign-off. "1st to a person, the rest paid" → "the checks pay
  nothing; a person's sign-off pays every place at once". "1st disqualified after 2nd to 8th were paid … the difference" (the top-up)
  → removed with the top-up code; "disqualified before the sign-off … undone" and the review's probe 2 (after the sign-off) replace it.
  "a prize that fails goes to a person" and "a prize goes to a person when the deep check couldn't read …" → "the checks: one that fails
  stays held … notes for unread games and reports". The admin page test → the sign-off card's version. The probe 2 test's second line
  (the moved-up 2nd at 1st) checks they show at 1st with the 12,000 they were paid.
- `packages/server/test/events-do.test.ts`: results now end after their round's start (the round starts on its minute); the late-report
  test asks from the round's start.
- `packages/server/test/account-data.test.ts`: the pinned `events` columns gain `round_starts_at`.
- `e2e/events.spec.ts`, the pop-up test: it makes this week's rows itself, as the cron would (reads no longer write).

### New tests

`events.test.ts`: look then pay; two sign-offs at once; probes 1, 2 and 3; the floor; disqualify and undo before the sign-off; struck
before the sign-off and cleared after it; a ban while it runs; the prize table only going up; the checks' notes and the sign-off facts; shared devices; a person's board result and removal;
the ranked refusal (`inCupPlay`); the boards' order; the list's reads. `events-do.test.ts`: a game object that only errors. `alerts.test.ts`:
the clock's page, the sign-off note and the digest line. `duel-room.test.ts`: the versus moment until the round's start. Core: the
511-player probe under a time limit, the fallback, the round's start on a whole minute, a shared place by id. App: the pull guard, the
round start line.

### e2e specs this PR runs

`e2e/events.spec.ts` (the Cup: `events.ts`, `EventsUI.tsx`, the server's events files), plus whatever `e2e/areas.json` maps for
`App.tsx`, `Duel.tsx`, `index.ts` and `fairplay.ts`; with `full-e2e`, everything.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvDoTRsvnZsqph2JyY
