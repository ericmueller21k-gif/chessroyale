# #1195's review: the Shoulds (Dec 3, 2026)

- **S1, one game at a time survives an eviction:** each account's latest game is also stored (`playing:<uid>`), written before anyone hears
  the code. The brief said to read it on a miss; I read every key once as the object starts instead, so the first ask stays as quick as
  before (an await before the line made a second player miss a running batch) and keys older than three hours are deleted there and as
  the queue's memory lets go of them. A per-region queue (`CAPACITY.queue.byRegion`) would still need D1; it's off.
- **S2, the town's seating tells only the town's searchers:** `townSeated(told)` marks as told only the players whose ticket said `town`.
  The narrow fix, as the review advised: a home player with a second account in that town and a client that stops asking could still
  cancel for free, which needs a modified client and a second account.
- **S3:** a `townSeated` call that throws frees the table, as one that answers no already did.
- **S4:** a socket's hello flag is set before the first await and read again just before the check, so a burst of hellos costs one hello's
  reads and write. The per-socket rate and size limits arrive with #1194, which merges first; the area page and the hello decision say so.
