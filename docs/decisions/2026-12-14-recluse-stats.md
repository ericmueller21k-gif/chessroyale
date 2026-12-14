# The Hidden Boss's measuring stick (Dec 14, 2026)

**Eric (Dec 13):** "We should put somewhere in a database like the amount of challenges and record it so that we can make adjustments.
Like we should see the average ELO of the players challenging it, how far they get, who wins, and then we can adjust it... It should
have its separate sort of measuring stick like that."

## What was there

- `results.forms_beaten` (Nov 26) and `team_won` on each person's result: how far one person's fight went, with no team, no start
  ratings, no settings and nothing of phase 2's boards.
- The health view's `<day>:recluse` (positions searched) and `<day>:recluse-none` (no-result fights): counts per day, not fights.

Both stay as they are. The fight's row reuses their rules: how far a fight got follows the same forms (`RECLUSE_FORMS`), and its no
result is the lobby's own (`recluse1.none`, `recluse2.done.noResult`).

## What's new

- **Two D1 tables** (`packages/server/src/recluse-stats.ts`, made at runtime with the rest of the schema, as every table here):
  `recluse_fights`, one row a fight online, naming nobody (when, where, test or not, people and bots, the team's average rating at the
  start, his strength settings as JSON, child beaten, man beaten, phase 2 boards won, the people's hearts lost, the outcome and how,
  and a detail JSON with each form's moves and each board's seat, result, how, hearts and moves); and `recluse_fighters`, one row a
  person with an account (the fight, their seat, account, rating at the start), indexed by account.
- **Written by the lobby's Durable Object beside the results**, as the match reaches them (`LobbyRecord.recluseRow`, `writeRecluseRow`),
  keyed by the lobby's code and the fight's start, so a retry adds nothing.
- **The admins' view** on `/admin/ops` ("The Hidden Boss's fights", `?fights=N` days): the totals by the team's rating band, one table
  per strength setting in force, then the latest 10 fights. Added up in SQL over the index on `at` (ops.md's rule: a read never grows
  with a table's size). Nothing player-facing.
- **Settings:** `RECLUSE_STATS` (`days` 30, `maxDays` 365, `bands` from 1000 to 2000 by 200, `latest` 10).

## Calls made

1. **Two tables, not a JSON list of players on the fight's row.** Deleting an account and "Download my data" then read one index
   (`recluse_fighters.user_id`) instead of scanning every fight's JSON (ops.md: a read never grows with a table's size).
2. **Deleting an account deletes its `recluse_fighters` rows; the fight's row stays.** It names nobody; its average rating still holds
   the deleted player's part, so his numbers stay right, as kept results do. The privacy policy's "Matches, ratings and ranks" already
   covers it ("each match's mode and result ... scores and stats ... your ratings ... balancing the game"), so its text is unchanged.
   A guest signing in to an existing account moves its rows to the account with its results, so nothing stays under the guest's id.
3. **Solo fights aren't recorded.** Today a solo fight against him is an admin's Boss alone or a solo 50 v 50 final, which nobody reaches
   since the 50 v 50 rework, and a solo result is the device's word. Recording it can come with a player-facing solo fight.
4. **Test fights are marked, not dropped** (`test` = 1): a lobby a test switch made, an admin's 🏆 or ultimate trigger, a practice seat,
   or his room filled by an admin's test bots (the room's only bots). The totals leave them out and say how many; the latest list shows
   them, marked. The e2e suite's fights are test fights.
5. **A fight's rating band is its team's average at the start** (people with a rating; bots and guests without one left out). "Avg
   rating" counts each rated person once.
6. **The rates' denominators:** Child beaten is of the fights that met him; Man beaten and Team won are of every fight; Phase 2 won is of
   the fights that reached phase 2 and were decided (no result left out). Each rate shows its count, "50% (2 of 4)".
7. **Hearts lost counts the people's boards only:** the bots' slow thinks are ours, not a player's.
8. **One table per strength setting:** his settings change (the child's ramp did on Dec 13), so fights under different settings are
   never added together. The setting is stored with each fight as JSON and grouped by it.
9. **A row still failing to write 30 minutes after its first failure (`MATCH_SAVE.strictMinutes`) is dropped and counted**
   (`lobby.recluseRowDropped`): it's numbers for tuning him, never a player's result, so it never holds a lobby open for a day.
10. **The man's "level" stored is the battle's own** (`boss.elo`), beside the Maia rating he plays at, so a change to his fixed level
    shows as its own table.
