# Brief: the judges' audits verify after once the day's budget is spent (Dec 4)

Eric (Dec 4), asked whether to raise the daily audit budget (audit pass 1, finding 2): "I thought we had a cheaper way of doing this you
found last week? I recall in the convoing asking about finding a better overall idea to solve this issue that's cheaper". He means
"verify after" (notes/design-solo-pay-server-bosses.md, section 15, Dec 3): devices play, the room logs, and the residents' host (already
on all the time, already taking fair play's 1 v 1 deep checks from a server queue, about a quarter of its vCPU used) replays later.
That design was for boss floors; it was never applied to the judges' audits.

The director's call (Dec 4): keep live audits while `ENGINE_SERVER.auditDailySearches` lasts (no change on a normal day). Once
`checksSpent`, an audit no longer fails closed: the job settles on the two devices' agreed numbers as an unaudited job would, and the job
(its position, the two answers and the seeds) goes on a queue the residents' host re-scores minutes later with the same Stockfish build
and node count. A difference of `soloBlame` (50) points or more on any move is a failed audit after the fact: a strike on each device's
account by today's `recordJudgeStrikes`, and nothing else. Honest players are never benched, unvouched or paid as solo because the
budget ran out. Lone answers (one judge alone) keep their live check while the budget lasts; once spent, design the same fallback or
say why not.

What the design must answer, with numbers: the queue's size at 1,000 and 10,000 daily players and the residents' host's headroom; how a
job is kept for replay (where, how long, deleted after); whether the host's Stockfish matches the engine server's numbers closely enough
for the 50-point line (measure on recorded jobs, as section 15.2 did for boss requests); what happens when the host is down or behind
(the queue waits; no strikes from a stale queue); and the cost (the host is a flat cost already paid: say if it grows).

Lane: fair play and the engine server, full lane, Opus xhigh. Design first (a short design file in notes/), then the code. Update
docs/areas/fairplay.md and engine.md and write a decision note. Tests: an audit past the budget lands on the queue and the job settles;
a replay that differs strikes; a host that's behind strikes no one.
