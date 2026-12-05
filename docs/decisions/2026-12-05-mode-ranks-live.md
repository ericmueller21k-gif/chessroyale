# Ranked 50 v 50 and Squads on for players (Dec 5, 2026)

Eric, Dec 5: "Why isn't 50v50 and squad ranked on? ... There's no non-ranked modes available right now. Everything's just ranked by
default so whatever we got to do to get those up and running. We should be able to reuse a lot of the same logic and code from the 1v1
ranked." `MODE_RANKS_LIVE` is on for both; `PAUSE_MODE_RANKS` stays the kill switch. How it works: [ranked.md](../areas/ranked.md),
"Mode ranks". The screens are job R2 (the design's PR 5).

**Calls (the director can reverse any):**
1. **Last place** (the audit's pass 3, #1): nobody is last unless a real player finished strictly ahead, so a lone finisher whose rivals
   left and a field all tied are never last; 1st wins over last. Squads takes the same rule (`lastPlaceRule`; PR 4's N1). With placement
   alone it changes no Squads result today, but there is one rule.
2. **Seeding** (#2): a new rank seeds from the player's ranked rating in another mode only (50 v 50 from 1 v 1; Squads from 50 v 50,
   else 1 v 1), else 1500, and never from `users.rating`. `seedRating` stays, since it clamps the seed and 1 v 1's sim seeds through it.
3. **Leaves:** each mode's marks lock that mode alone, by `LEAVES`' numbers (8 among its last 20 counted matches lock it for 24 hours).
   PLAY is refused (403, 1 v 1's shape), and a party with a locked member waits with a line naming them, so a party of one can't get
   round it. The lock is read on every ask, a ticket or not (the matchmaker starts a new search for a ticket it never issued, and a
   lock can begin while the player is in line; #1252's review, F1). A leave is marked only in a match with someone to compare with
   (held or not), since only counted matches clear the window (F2). **No delayed queue in these modes:** a bot at the leaver's own
   level takes the seat, so a leave costs the others little, and the fee and the lock carry the penalty. A hold of minutes would also
   read as "Servers are busy" on today's queue screens and would need the shared matchmaker changed. `rankedLeaves(…, mode)` already
   works out `delaySec` if the director wants it later, and it's ready for home's line (R2).
4. **The 50 v 50 party's queue line** now shows the server's own line. It's the same words while servers are busy; now also a resting
   mode's line and the lock's.

**What 50 v 50's rank points rest on (the design's risk 1; #1249, judge verify-after, merged Dec 5:
[its note](2026-12-04-judge-verify-after.md)).** Both parts of a pair's result come from the judges' scores, which players' devices work
out: the cuts that set places, and the points a move. So the 30% score part adds no new trust surface. A sampled share of jobs is
audited, and every later round of a pair already seen together. Within the day's engine-server checks, an audited lie never scores.
Before #1249, past them, that judge's own result was unranked (`unauditedFor`). Now that job settles on the devices' numbers and is
replayed within hours (a lobby with no replay queue still fails closed as before). A ring's lie then scores that match and the ring's
ranks move, a replay 50 or more off opens a watch, and a person's ban pays every 50 v 50 victim back (Rank Protection). That's the right
trade for ranks too: failing closed would leave most evening results unranked once the checks run out. **What must hold:**
(a) the replays run (a check unreplayed in 24 hours strikes nobody, so `judges.replayExpired` should stay near zero); (b) watch cases from
strikes get read, since a strike alone never bans; (c) Rank Protection keeps listing 50 v 50. #1249's `soloBlame` finding (an honest
phone 50.3 off on 1 job in 300) costs watches, not rank points. Squads' rank is placement alone (game results), so no judges' scores.

**Open:** Rank Protection doesn't list Squads yet (its named follow-up in ranked.md), so a banned Squads cheater's victims get nothing back.
