# A 50 v 50 party's leader who has left the match (Dec 30, 2026)

Tested with three browsers: the leader closed the tab in the party, in line, during the match and at the results. The lead passed on after
20 s in the party or in line, and 60 s after the match ended. One wait was too long: a friend back from the match first waited on a leader
who had closed the tab for as long as anyone in the party played on (702 s in one test; 110 s now, with the match still on).

- The lobby now tells the party since when its leader is out of the match, by the match's own rule (`outOfMatchSince`): they resigned, were
  taken out for missed moves, have been gone `LEAVING.awayMs` (2 minutes, cut or not), or never came in. Their 60 s (`PARTY_LEAD.afterGameMs`) count from then, so a closed tab passes
  the lead on after about 3 minutes.
- A leader still in the match, or cut and watching it, keeps the lead as before ([party-lead](2026-12-30-party-lead.md)).
- Boss and Squads parties are unchanged: they ask their rooms their own way.
