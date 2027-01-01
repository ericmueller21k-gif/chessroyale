# Independent review: 50 v 50's daily limit on rank points from small matches

Read-only review of `claude/anticheat-not-engines` at **0ece96ebc5d347c322d97a89ed5bf3d05f0ee53a** (body: `notes/pr-body-small-crowd-limit.md`; rules: `rules-common.md`, CLAUDE.md,
docs/rules/writing.md, docs/areas/ranked.md on that branch). Eric, Dec 31: "that's fine". His other rule stands: "It's always ranked. There is no unranked unless it's a private lobby." Full lane: rank
points. Don't wait on CI. About 45 minutes.

Check, with your own tests (branch `review/small-crowd-limit`, not for merging):
1. **The sum is right:** net of gains and losses over a rolling 24 hours, from small matches only; a match counted as small or not by real opponents (bots, party members, people who left, a
   reconnect, a seat a bot took over); the limit's edge at exactly +40; a result undone by Undo, a ban or a closed case; season change; placement matches; Rank Protection.
2. **Races:** two matches ending together, a write that fails and tries again, the same result written twice. Points never lost or given twice; a match's other rewards unaffected by the new failure.
3. **Nothing else moves:** Squads, 1 v 1, raids, the hidden rating, XP and coins; matches with 10 or more real opponents.
4. **Cost:** the added read per player per match (indexed? rows read?) on a database with a year of results.
5. **The end page:** the changed order of XP and rank points only when the limit applies; the line at the 8 key sizes in six languages; nothing else shifts; true every time it shows.
6. The Handbook line doesn't break `packages/app/test/handbook.test.ts`'s rules, and no public text explains how somebody could gain from small matches.

Verdict first (ship, ship after fixes, or stop), then findings by weight with file:line and how you proved each, to the director and to the author (session_01JuCWRs42FjvAVhBM1dZM31). A way around
the limit goes by message only, never on a public branch.
