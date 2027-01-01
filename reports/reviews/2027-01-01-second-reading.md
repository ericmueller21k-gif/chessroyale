# Review: the two-game rule's second reading, for people who mix choices (claude/anticheat-duel at 80578a038)

**Verdict: SHIP.** The code does what it says. One number belongs in the decision note before the director signs it off (1 below).

## The author's three questions

1. **Can the first reading's result change?** Not for anyone it pools or notices. I ran the old and new `duelOdds` on 12,000 made-up players: no pooling
   and no notice was lost, and no level went down in the 2,400 I checked. For a player on the first choice every time nothing changed at all. Only
   the words can change: when both readings are past their bars, the case page shows the one further past, so a player the first reading pools can read
   "mixing in its 2nd and 3rd choices" (81 of 278 made-up half-mixers). Harmless.
2. **Does it hold up an honest player's release?** Not in what I ran: 60 made-up people got the same result at the same game with and without it. It
   can't lock: none of 240 was locked by it, and giving the lock its bars back fails three tests. I read the pool simulation's 100% but couldn't run it
   again, as its games aren't here.
3. **The Cup's card saying less than the live rule.** Right to leave. Where the live rule is past its bar the winner is pooled, so their prize waits for a
   person whatever the card says.

## Findings

1. **The first reading did much worse on the 300 unseen people than on those it was set on, and the decision note doesn't say so.** Should add. None was
   pooled, but carried to 100 games it's 14.4 per 1,000 against 0.6 (90% range 0.6 to 81; `two-games-mix-unseen.txt`). Most of it is one honest player
   whose pair read 7.4 against the bar of 9.6; without the nearest player at each length it adds up to about 2.8. The note says both readings move about 4
   in 1,000, and the area page gives only the 1.7 for all 1,135 people together, most of whom it was set on. It was named beforehand as deciding
   nothing, so the pass stands. The first reading is already live, so its wrong poolings are worth counting from the start.
2. **The second reading's own 1.6 is a pass, but a wide one.** The mark was 2 and its range is 0.1 to 4.7. The script's header compares it with 1.0, which
   came from another method; by this test's own sums the people it was set on give 0.1. Worth a line in the note.
3. **Nobody has measured how many mixers get out of the pool.** `two-games-pool.ts` plays only people on an engine's first choice every time. Among 60
   made-up players on any of the top 3, all got out within 20 games without this reading and 10 with it. Those aren't real games, so only the
   direction counts. Not a blocker: worth the same simulation with mixers.
4. **No test guards the second reading's notice.** With `|| mix.noticed` taken out, all 219 anticheat tests still pass: the test's game is noticed by the
   first reading too. Needs a game only the second one notices.

## Checks

Undone one at a time, six of seven pieces failed a test (the lock, the pooling, the run shown, the empty bars, the ranked game between, the resident
games); the seventh is finding 4. The pass mark and every number of the reading were committed at 32c1933b5 and haven't changed since; afterwards only
the two tables and the Cup's honest mark (3.1 to 7.4) were added. Typecheck passed in every package; 433 tests passed (anticheat, detection, pool, events).
Not run: e2e, the full suites, the real-games scripts. Not reviewed: the bench and tower party changes that came in with #2022's commit.
