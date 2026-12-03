# A day streak on home: mockup (Dec 3)

From the retention review (orphan branch review/fable-retention, review.md, "The one change I'd make first"): nothing counts the days a
player comes back, and the daily reward (+200 XP and a crate) is shown nowhere before it's paid. Agent `hub`, Opus, effort high.
Mockup only: Eric approves before the build (mockup first for anything new).

Build it for real on branch `claude/day-streak` so the build reuses it, and send stills (phone 390 × 844 and computer 1440 × 900, dark
and light, about 8) on `stills/day-streak` with a README of open questions. The proposal to show:
- The count: days in a row with a `daily:` ledger op (the daily reward already pays once a day: check `XP.dailyBonus`, the ledger and
  how a day is cut, in whose time zone). One missed day a week is forgiven. Say what the server change is; no new tracking if avoidable.
- On home: a flame and the number in the hero, and a fixed strip of 7 days, each greyed until earned (nothing hidden or shifting:
  the strip keeps its size and place every day, day 1 to day 7, and the week after). Today's reward shown before it's paid.
- Prizes (Eric's call, so show them as a proposal and list them in the README): a crate key on day 3 and a boss crate pick on day 7.
  A Crate Key sale for coins is being built now (claude/keys-for-coins), so keys matter.
- Where it sits on a phone without pushing anything else down (show before and after of home).
Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md, docs/areas/hub.md and the XP area page first. Report in 5
lines. Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By.
