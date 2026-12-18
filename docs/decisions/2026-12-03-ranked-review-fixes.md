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
- **S5:** `newAccounts.pointsPerDay` (80); its own note, [2026-12-03-new-accounts-cap.md](2026-12-03-new-accounts-cap.md).
- **S6:** the probe `unrated-owed` is a test, with one each for the pool's undo, the profile's filter, `pairToday`'s end bound, the retry's
  answer, the phases and the town's false branch; each fails under the review's mutation. Nits: the retry answers from the row (1),
  `SHARED_MATCH` takes a range (2), the area page says a dodge's fee stands in an unranked game and a leave's doesn't (3), and that an
  unranked game still pays XP and play coins (5); xp.ts's comment says review only holds back play coins now (4, unchanged otherwise).
