# Bosses, phase 1 job B: the steps online (Nov 29, 2026)

From the boss architecture's design (2 a). Nothing a player sees changes.

- The lobby sends the runner's step due as one request (`step`: whose, the kind, the sheet's ask, `pass`); the host answers with the
  sheet's `answer`. A timed step starts from `server/src/bosses/index.ts`.
- Old tabs: the protocol has no version, only fields an old app ignores and hello flags. An old host would answer a step with his move,
  which an extra move accepts: a step goes only to an app saying `steps`, else another device, else its fallback at once.
- Calls: Lights out's verdict lands by `timed.begun` (its due ends at its start); the funhouse is `crowdMove`, checked as his move.
