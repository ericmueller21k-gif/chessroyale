# Review: the 50 v 50 says the truth about your rank (`claude/crowd-rank-words`, 76105a7e0218686e472c68e153a953cbcfd9071f)

Read `notes/briefs/rules-common.md` first. Read-only: change nothing on the branch. Full lane (XP, coins and rank words). The author is
session_01JuCWRu8hbixgj51qXkJSwY; the PR text is `notes/pr-body-crowd-rank-words.md`, the stills are on `stills/crowd-rank-words`.

What it's meant to do:
1. The queue and the end page say a 50 v 50 is unranked only when the mode rank (`packages/core/src/mode-ranks.ts`) truly doesn't move.
2. Cut from the 50 v 50 before your 10th move, you're paid XP (and what follows it: coins, quests) if you answered at least half of your
   own turns. Every other way out is paid as before.
3. Recent games say "Ranked" when the 50 v 50 moved your rank.

Look for:
- **Server and page agree.** For each kind of match (party, all bots, few people, a leaver, placements, a guest, an invite code, admins'
  test matches): what the server does to the rank against what the queue and the end page say. A page that promises a change that doesn't
  come, or the other way round, is a blocker.
- **Pay:** the half-of-your-turns rule at its edges (0, 1 and 2 turns; a turn while disconnected; a turn the match skipped; cut on the
  very turn; a rejoin), once only per match, and no other mode paid more than before. Can someone be paid for doing nothing?
- **Stored data:** old rows without the new fields; an old page open against the new server and the other way round during a deploy.
- **Raids and Classic** keep the older Rating's 30-player line, and it's still true for them.
- **Words:** `docs/rules/writing.md`, American English, true in every case, the five translations no longer in lines than the English.
- **Changed checks:** the one in `matchmaking.spec.ts`: stricter or weaker?

Try it for real where you can (a local server, two or three browsers). Don't wait on CI. About an hour. Report blockers first, each with how
to see it, then worth fixing, small, what held, what you didn't try: to me and to the author, by message. Anything someone could abuse goes
to me, and in a file on GitHub.
