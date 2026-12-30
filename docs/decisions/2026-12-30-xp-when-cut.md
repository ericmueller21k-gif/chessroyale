# Being cut from a 50 v 50 counts as finishing it, for XP (Dec 30, 2026)

**Found:** after a Random opening the first cut (move 14) comes on about your 6th turn, so everyone it took got "No XP: the game ended
before move 10", though the game had passed it. **Director:** being cut counts as finishing if you answered at least half of your own turns
before it; every other way out keeps the 10-turn rule, and leaving on purpose still pays nothing.
**The rule** (core `gameXp`): cut, under 10 moves: half or more pays XP, coins and quests; under half, "No XP: you missed more than half of
your turns." The daily reward still needs 15 moves. Turns count those of your team until the cut, picked or missed (`xpSpan`).
**The sentences:** under 10 moves in a game that did reach move 10 (missed turns, a Random opening) now says "No XP: you played fewer than 10
moves.", in raids too. "The game ended before move 10" and "you resigned before move 10" stay where they're true.
