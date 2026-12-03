# The solo check's delta review: no base that does nothing, Chess960's ends, the move limit by plies (Dec 3, 2026)

The delta review of #1192, S1 and S3: four kinds of record with no game in them still paid (D1 to D4). **Calls** (`checkSoloLog`):
**D1:** the boss kit to the cap shows no power writes a base that leaves the pieces and the side to move as they were, so one is refused;
five bosses write passes (the pieces as they were, the other side to move: Hollow, Chub & Chirp, the gardener, Dash, Chandy), so a pass
keeps the repetition count going through it, where `boardEnd` starts it again (stricter than the runner; the kit to the cap guards it).
**D2:** a Chess960 stretch ends as `gameEnd960` ends it (`position960`: its repetition key, fifty moves, too little material). **D3:**
several powers write a base with another move number, so a base's move number is never read: the 50 v 50's limit counts the plies
played, after Black's move 60 as `crowdLimitReached` (Nit 2). **D4:** Classic's check stays as it is until its rework, and the docs say
what the check stops and that any record that passes can be sent again. Honest games are tested as `soloLog()` builds them: a 50 v 50
from a Freestyle start restarted on a new shuffle, one restarted from the usual start, and a Classic game (app's `solo-log-honest.test.ts`).
