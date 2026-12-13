# Brief: a quick review of the Stranger's Cyclone (boss lane, one pass)

Model Opus, effort `high`. Read-only, about 30 minutes: no fuzz marathons, no fix rounds. Branch under review `claude/stranger-cyclone`
(its PR body `notes/pr-body-stranger-cyclone.md`, the brief `notes/briefs/stranger-cyclone.md`, the decision
`docs/decisions/2026-12-13-stranger-cyclone.md`, stills on branch `stills/stranger-cyclone`).

## Look hardest at
1. **Hidden information online:** which of the three is real must never reach a client (views, events, the host's requests and
   scores, timing, piece ids or ordering, the vanish order, sounds). Solo is local, which is fine. Say how a cheater with dev tools
   could tell, if they can.
2. **Rules:** fakes are real pieces to the engine but never moved by him; capturing a fake gives no material, no QUEEN SLAIN, his line;
   capturing the real one vanishes the rest; the vanish only into a legal position; the hold (3 turns) and "unless in danger"
   (`cycloneDanger`); at most 2 a battle; the ult-quiet rule (#1396: no power the turn before his ultimate, during it, the turn after)
   and floor-wide waits; the God King's Last Stand and the judge with fakes on the board; fair play skipped while fakes stand.
3. **The Stockfish piece-count limit** (call 1 in the decision): it waits until a kind fits. How often does a real floor-20+ battle
   ever get one? Estimate from the boss kit or a short look at typical games; if it's rare, say so and propose the least-code fix.
4. **On screen:** in the director's phone stills the twister mostly covers the boss bar's name ("The Stranger"), and the dock line
   "Stranger: One piece became t…" is cut off on a phone (the dock line must be whole on a phone: LESSONS). Check both at the key
   sizes; nothing shifts.
5. **Lines:** the new rule (docs/rules/eric.md, "Boss lines", #1399): his Cyclone announce at least 4 lines, other new moments 3+.

## Output
Findings ranked (blocker / should / nit), each with file:line and a concrete fix, written to `notes/review-stranger-cyclone.md` on
claude/director-notes (pull --no-rebase, push), then report with send_message to the director. Don't push to the branch under review.
Standing rules: American English; no secrets; never list processes or read auth/config files.
