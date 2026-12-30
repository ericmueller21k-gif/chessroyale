# Being cut from a 50 v 50 counts as finishing it, for XP (Dec 30, 2026)

**Found:** a Random opening plays 4 moves itself, so its first cut (after move 14) comes after your 10th turn. Someone cut there who had
answered 7 to 9 of the 10 got "No XP: the game ended before move 10", though the game had passed it. (A Normal start gives 14 turns.)
**Director:** being cut isn't your choice, so it counts as finishing if you answered at least half of your turns until then: XP, coins and
quests. Every other way out keeps the 10-turn rule, and leaving pays nothing. The daily reward still needs 15 moves.
**The half** is a safety net in core `gameXp`: the 4th miss removes you, so nobody cut today has missed more than 3 of 10.
**The sentence:** under 10 moves in a game that did reach move 10 now says "No XP: you played fewer than 10 moves.", in raids too.
