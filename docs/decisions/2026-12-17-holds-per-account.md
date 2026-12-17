# The matchmaker's holds: one per account (Dec 17, 2026)

ROADMAP, "Launch readiness" 7 (PR #601's review, minor 8): a 50 v 50's, raid's or Squads' PLAY made a ticket per press, so an account
that queued twice (two tabs, or a script) was in line twice and held two seats in the lobby; the one never claimed kept a seat from
others until it lapsed (20 s), and a bot took it at the fill. Now:

- **Every ticket carries its account** (`info.uid`, from the session, never the app), so `QueueCore.enqueue` answers a second press
  with the account's ticket while it's in line or being seated, as ranked 1 v 1's already did. Only 1 v 1's tickets keep a
  "playing" game (`duelTicketComplete`).
- **The lobby holds one seat per account** (`lobby-do.ts reserveSeats`): an account that holds one there, or a seat, is placed with
  nothing more held, and its hold goes when it takes its seat.

**Left out:** a Squads lobby's holds (its `solos` are stored times with no account; changing them changes a stored record), so there
only the line is per account. An account placed in two different lobbies (its first one filled meanwhile) holds one in each for 20 s.
