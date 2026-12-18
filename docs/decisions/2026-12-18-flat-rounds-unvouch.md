# A round or job nobody scored unvouches (Dec 18, 2026)

Lane: fairplay. The follow-ups of #1453 (Dec 17, item 2): a lone silent device got every round scored flat and the match still paid
as checked. The director recommended unvouching and told Eric.

**What changed** (`packages/server/src/lobby.ts`):
- `scoreTimeout`: a round scored as nobody could (every pick the same) unvouches the match, as a host scoring a round alone already does.
- `settleTask`: a judged job nobody could score (every judge silent or gone, nobody left to ask) fails closed for every device given it
  where audits are due (`unaudit`, as an answer used alone does), and otherwise unvouches the match (as a dispute with no verdict does).

**Why it costs honest players nothing new:** any round a host answers unvouches the match already, so the first change only touches
matches where no round was ever scored; those had their bots picking at random and paid and ranked as checked. A judged job reaches
"nobody" only once every judge device in the match was tried, which in a big lobby means a mass drop. The silent partner of an answer
used alone is already marked the same way (`useAlone`).

**Left as is:** the results line "Only one device checked this match" now also shows where no device scored. Rewording it is the hub's
call.

Tests: `device-trust.test.ts` and `judges-audit.test.ts`; the three checks fail on the old code.
