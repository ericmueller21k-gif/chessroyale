# #1195's review: the Shoulds (Dec 3, 2026)

- **S1, one game at a time survives an eviction:** each account's latest game is also stored (`playing:<uid>`), written before anyone hears
  the code. The brief said to read it on a miss; I read every key once as the object starts instead, so the first ask stays as quick as
  before (an await before the line made a second player miss a running batch) and keys older than three hours are deleted there and as
  the queue's memory lets go of them. A per-region queue (`CAPACITY.queue.byRegion`) would still need D1; it's off.
