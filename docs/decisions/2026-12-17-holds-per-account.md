# The matchmaker's holds: one per account (Dec 17, 2026)

ROADMAP, "Launch readiness" 7 (PR #601's review, minor 8): a 50 v 50's, raid's or Squads' PLAY made a ticket per press, so an account
that queued twice (two tabs, or a script) held two seats; the one never claimed kept a seat from others for 20 s. Now:

- **Every ticket carries its account** (`info.uid`, from the session), so `QueueCore.enqueue` answers a second press with the
  account's ticket while it's in line or being seated. Only 1 v 1's tickets keep a "playing" game.
- **The lobby holds one seat per account** (`lobby-do.ts reserveSeats`): an account that holds one there, or a seat, is placed with
  nothing more held, and its hold goes when it takes its seat.

**Left out:** an account placed in two different lobbies (its first one filled meanwhile) holds one in each for 20 s.

## Neon round 1 (Dec 17)

- **A lobby that no longer takes players takes no ticket.** `reserveSeats` looked at "this account sits here" before the room, so a
  PLAY after a match led back into the lobby just played. (The reviewer's first finding wasn't real: the matchmaker keeps no seat
  count.)
- **Squads holds one seat per solo player's account** (the second finding: one account could hold all 32). `squads-do.ts
  reserveGroups` keeps them in memory (`soloHolds`); the stored `solos` are unchanged. An object asleep wakes without them: two holds
  for a moment at most. Parties are unchanged.
