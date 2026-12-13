# Brief: a measuring stick for the Hidden Boss (Eric, Dec 13)

Model Opus, effort `xhigh` (stored data: a D1 table and migration). Lane: full (`full-e2e` label, an independent review). Branch
`claude/recluse-stats` from main. Runs alone (the xhigh cap).

## Eric's words (Dec 13)
"his moves seemed like really bad... We may just need to adjust it later if... people actually play it and are just beating it at too
high of a rate. We'll keep it for now. We'll keep an eye on that... We should put somewhere in a database like the amount of challenges
and record it so that we can make adjustments. Like we should see the average ELO of the players challenging it, how far they get,
who wins, and then we can adjust it... It should have its separate sort of measuring stick like that."

## What to build
- First check what is already stored about boss fights and the Hidden Boss (D1 tables, the health view's "<day>:recluse" row,
  match records) and reuse it where it fits.
- One row per Hidden Boss fight (online; solo too if it can be recorded honestly, marked as such; test games marked or left out):
  when, solo or online, the players (account ids, their ratings at the start, the team's average), his strength settings in force
  (phase 1 Maia rating ramp, phase 2 `RECLUSE_ONLINE.strength` and nodes/window), how far it got (child beaten? man beaten? phase 2
  boards won of 4, each board's result and how: mate, time, hearts), hearts lost, moves, and who won.
- An admin view: the totals and rates by rating band (fights, child beaten %, man beaten %, phase 2 win %, average challenger rating),
  on the admin pages that exist (check `/admin`). Nothing player-facing.
- Settings in settings.ts; area page; decision note; the migration per the repo's D1 rules.
- Checks: unit tests for the record's shape and the summary math; one e2e check that a fight writes its row.
