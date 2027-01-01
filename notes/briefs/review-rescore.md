# Review: our program's say in every ranked 1 v 1 game (the re-score)

Read the top of `notes/briefs/rules-common.md` first, then CLAUDE.md on main ("Treat this repo as private"), `docs/areas/anticheat-v1.md` and `docs/decisions/2027-01-01-duel-rescore.md`. The code: claude/anticheat-judges at 31d4bef107ed3652917edb6e72a3632c94f68df5, against main 0b4a53f2f. Full lane: an independent review. About 45 minutes, no fuzz marathons.

Players' own devices score each finished game. This change has our program score two of each player's moves afterwards, and the rest of the game where a number differs. Check:

1. **No result waits for it or changes by it:** the result, rank points, rating, Cup prizes, the settling time. What a player can see of it: nothing.
2. **Two writers on one row:** the re-score, the deep check, the prices, a late device, the Cup's `eventDeepCheck`, a review closing, an account deleted. Each order of each pair: is a write lost, doubled, or made on a row that has changed? The three guards: a correction only if the row is unchanged, `residentDeep` writes only its own fields, the index `ranked_1v1_games_spot`.
3. **Honest players:** can a difference between builds, an update mid-game, an old phone or a voided, resigned or very short game put a notice or a move to the silent pool on someone who did nothing? A difference alone must raise nothing.
4. **The two-game rule and its second reading:** the same numbers before and after for a game with no difference; what happens to a notice while prices are waiting; a player moved on numbers later corrected stays in the pool until the normal release: is that shown to the person who looks, and is it ever unfair enough to need more?
5. **The host:** its order of work, a backlog, a restart, the host off for a day, the daily limits. Nothing may wait for ever or push out the deep checks.
6. **Stored data:** the index on a filled database, twice, and an undone deploy; D1 rows read and written for one game against today's.
7. Checks changed, old to new.

Findings on your own branch review/duel-rescore (reports/reviews/2027-01-01-duel-rescore.md: file:line, the steps, what happens, how bad, the smallest fix), failing probes beside them. Then tell the director (session_01JuCWRvS8s1R844zXALBNfq) and the author (session_01JuCWRtWVkafY8ikhuYHd1q): SHIP, SHIP AFTER FIXES or NOT YET. Fix nothing on the author's branch.
