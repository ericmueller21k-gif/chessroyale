# Home's line: "N games played today" (Nov 28, 2026)

Eric: "let's change this now to say something like 'x games played today' but let's just fudge it a bit to be the last 24 hours … include
all recorded matches, solos, each battle tower, forfeits even, everything, we can dial this down later." The line is now "● 34 online ·
1,234 games played today" (phone and computer); "matches running" and "in queue" left it. **Counted:** `results` (solo games one a row,
Battle Tower floors and solo games left included; an online match once per lobby, however many players have a row), `ranked_1v1_games`
(every 1 v 1 played) and `ranked_conduct`'s dodges (a 1 v 1 aborted before both first moves, once a game). **Not counted (never recorded):**
games played only by bots, Auto chess, an online match with no account in it, a 1 v 1 aborted with no dodge. Matches, not players' rows
(the call). The hub counts at most every 5 minutes (`GAMES_TODAY`); `results` has no `played_at` index, so that count scans the table:
add one (a schema change) if it grows large.

**Later the same night (Eric):** "delete the total online players, don't delete the code just hide it." `LIVE_LINE.showOnline: false`
(settings.ts): the line is just "● 1,234 games played today"; `true` brings "34 online ·" back. `/api/live` still sends the count.
