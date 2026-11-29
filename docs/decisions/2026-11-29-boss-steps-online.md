# Bosses, phase 1 job B: the steps online (Nov 29, 2026)

From the boss architecture's design (2 a). Nothing a player sees changes.

- The lobby sends the step due as one request (`step`: whose, the kind, the sheet's ask); the host answers with the sheet's `answer`.
  A timed step starts from `server/src/bosses/index.ts`.
- Old tabs (the protocol has no version; an old host would answer a step with his move): a step goes only to an app saying `steps`.
  One rule, `canAnswer`, picks every host and checker while a step is asked (the review's S2); none: its fallback at once.
- Calls: Lights out's verdict lands by `timed.begun`; the funhouse is `crowdMove`, checked as his move; a step an older server held
  for the thinking minimum lands as the step (S1).
