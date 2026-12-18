# The Hidden Boss's measuring stick (Dec 14, 2026)

**Eric (Dec 13):** "We should see the average ELO of the players challenging it, how far they get, who wins, and then we can adjust it."

**What changed:** each online fight against him is a D1 row (`recluse_fights`, naming nobody), its people beside it
(`recluse_fighters`: account, seat, rating at the start), written beside the results. `/admin/ops` adds them up by the team's rating
band, one table per strength setting. `results.forms_beaten` and the health view's counts stay as they were.
[bosses.md](../areas/bosses.md), "His measuring stick".

**Calls:**
1. Two tables, so an account's download and deletion read one index. Guests get no fighter row (Eric, Dec 14: [no guest carry-over](2026-12-14-no-guest-carryover.md)).
2. Deleting an account deletes its people rows; the fight's row stays. The privacy policy's "Matches, ratings and ranks" covers it.
3. Solo fights aren't recorded: admins only today, and the device's word.
4. Test fights (a test switch, an admin's 🏆 or trigger, a practice seat, his room's test bots) are marked and left out of the totals.
5. The band is the team's average `users.rating` at the start.
6. Hearts lost counts people's boards only.
7. A row still failing 30 minutes after its first failure is dropped and counted.
