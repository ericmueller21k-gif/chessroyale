# The Weekly Cup's review fixes (Dec 3, 2026)

The review of #1187 (`review.md` on branch `review/weekly-cup`) found 5 Musts and 6 Shoulds. The calls made fixing them:

- **The rounds follow the field; never a rematch (M4).** A small field's round (up to 16 players) is paired only if the rounds after it
  can still be paired with no rematch and the color rules kept (a search over the rounds left; a pair level on their color wishes may
  take either color so the plan can be played). 8 players over 7 rounds is everyone meeting everyone, which this always finds. When
  players leave and no pairing without a rematch is left, the event ends there and keeps the rounds it played as its rounds (the page
  and standings say so). The rounds an event starts with are never more than its field can play (one fewer than an even field). Rules
  relax in this order: colors in a later round, colors this round, the look-ahead, then a second bye (N3: a color break beats a
  second bye). Measured with the review's probe: no rematch or color break in 1,000 random events at each of 8 to 12 and 16 players
  with nobody leaving (before: 13% of 8-player events had a rematch); the slowest round 2 ms. With 2% of players leaving every round,
  about a quarter of 8-player events end a round or two early, nearly always with 6 or fewer left who have all met.
- **Fair play never refuses an entry (M5).** Watch, review, pool and linked accounts sign up and play like anyone: a refusal only they
  got told them they're held. Their prizes go to a person, as before. A banned account can't sign in, so it never reaches the page.
  The cost: an honest player can meet a suspected one in a free, unrated event.
- **A disqualification after the payouts pays the difference (M1).** Each prize keeps what's paid of it (`paid_coins`). A player moved
  up is held again for the difference, through the checks and a person as any prize (a new 1st always waits for a person), and paid as
  its own ledger op (`event:<event>:<ledger id>:to<coins>`; what's paid only grows, so each is new). The new 1st gets the chest under
  the one-per-account guard. A player moved down keeps what they were paid. The admin page now lists the last five weeks' paid prizes,
  each with Disqualify.
- **Taking back a banned player's paid prize is a follow-up (S6).** It needs a take-back of earned coins (never purchased ones), the
  unopened chest or its ride, and a hook from fair play's ban. Until it lands, a person can disqualify a paid player (the others move
  up and are paid), and the struck player keeps what they were paid.
- **An admin's prize table decides the paid places (M2):** one per 4 checked in, up to the table's length, and a place with no coins
  is no prize. A prize whose payout fails goes to a person with the error, and the others are still paid.
- **A report sends a prize to a person (S2):** any report on one of the winner's event games, by its code, even before it raises a case.
  So does a game the deep check gave up on (S1).
