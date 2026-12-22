# Review: ranked 1 v 1's kept fair-play summary (Opus, high, read-only)

Branch `claude/duel-slow-evidence`; the PR's number is in your first message. Full lane: stored data and fair play. Read the diff against
main, `docs/decisions/2026-12-22-slow-total-summary.md`, the 1 v 1 part of `docs/areas/fairplay.md`, `docs/areas/ranked.md` (the
`ranked_1v1_games` row) and `docs/rules/eric.md`. You don't push, comment or change anything.

What to try to break:
1. **An honest player harmed.** The total from summaries must equal the total from whole games: rounding, sorting, anchored games, a game
   checked by devices and later by the server, a game cleared before its check settled, a Weekly Cup or unrated game, a game counted twice
   (whole and summary), the newest ten always whole.
2. **Something kept that shouldn't be.** After 90 days, after an account is deleted (either player's), while a case or an appeal is open, and
   after a ban is lifted. The summary must not let anyone rebuild the moves. Does the privacy page say exactly what the code does?
3. **The clearing job** (`purgeDuelGames`, batches of 200, up to 10 rounds): crashes halfway, runs twice at once, never finishes with a big
   backlog, rows read and written per run with 10,000 games a day (D1's costs), an index that isn't used.
4. **The database:** the column and the index on a new and on an old database, the same column order, a deploy where old code meets new rows.
5. **Tests:** does each new one fail when its part is removed? Is the changed check in `account-data.test.ts` right?

Report to the director by send_message: MERGE, or FIX FIRST with each finding (file:line, how it goes wrong, how bad, the smallest fix),
worst first; small points apart. Anything about how someone could slip past fair play goes only in that message, never in a public file.
