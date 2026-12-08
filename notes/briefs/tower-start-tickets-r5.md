# Tower tickets, round 5: tickets belong to the climb (Opus, effort xhigh: the ticket wallet)

Branch `claude/tower-start-tickets` (#1335, full lane, green 1386/0/0 at 3272a530). Commit on it, no force, no rebase.
Eric, Dec 8 (answering the restart-farm question): "The tickets are based on the run. When your run ends, your tickets go to 0.
I should have said that."
1. First read how tickets work today (server/src/tower.ts, tower-shop.ts, ledger.ts, the app's purse) and answer in your report:
   do they carry over between climbs now; where else they're earned or spent. If tickets are used anywhere OUTSIDE the tower,
   stop and send_message me before changing anything.
2. When a climb ends, any way it can end (lost, quit or abandoned, the tower finished, a stale run expired or replaced by a new
   start, a party climb ending for each member), the player's tickets go to 0: one ledger entry, idempotent per run (e.g. op
   `tower-end:<run id>`), in the same place the run is closed so it can't be skipped. The start-ticket pay already keys on the
   run id, so a restart then gains nothing (the farm closes; say so in the PR body).
3. Items already bought: don't change what happens to them. Report what happens now, so I can ask Eric if it matters.
4. Words: Handbook, battle-tower.md, accounts.md and any screen line that says tickets keep: "Tickets last for one climb. When it
   ends, they're gone." (docs/rules/writing.md). A decision note of about 5 lines with Eric's words.
Tests: server: each end path zeroes once; an end racing a buy/visit leaves no negative and no double; the next climb gets its 100.
Prove: typecheck, server and core tower tests, the tower e2e spec on phone if a screen line changes. `node scripts/impact.mjs --diff`.
Update notes/pr-body.md (checks old -> new). Push, send_message session_01JuCWRuPpvjpkJLcU3sM3cR, stop.
Commits end with only `Claude-Session: <your session URL>`.
