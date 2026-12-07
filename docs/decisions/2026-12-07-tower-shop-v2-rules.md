# Tower shop v2, phase A: the shop's rules (Dec 7)

Eric's approved design is [docs/ideas/tower-shop-v2.md](../ideas/tower-shop-v2.md); the brief is director-notes
`notes/briefs/tower-shop-v2-build.md`. Calls made while building it:

1. **Unbuilt items never show** (the brief: "a flag a row"). A new player's counter holds only the Extra Pawn until phase B, with the
   other two slots empty.
2. **"Floor" for the weights** is the deepest open climb's floor, or 1 with none, so it moves only when a floor ends or a climb begins.
3. **The roll moves after a solo floor's end is written,** in its own statement. An error between the two leaves the old counter for one
   more visit, which costs nothing. A party's moves in each copy's write batch, so the room's retry never moves it twice.
4. **The refresh fills from the first three** when fewer than six items can show.
5. **Selling pays half the item's price now.** Tickets aren't kept per item bought, so a price change re-prices what you hold.
6. **No selling while a floor of yours is under way,** solo or a party's, because what you hold is in it.
7. **Items go into a floor cheapest first,** since buy times aren't kept per item.
8. **Fair play still records one item a floor** (any item marks it helped). Every item and the helped moves come with phase C's migration.
9. **A floor begun before this deploy** keeps its one item, but its old use key isn't read, so a free leave then doesn't give it back.
   That's acceptable pre-launch.
10. **Slow Start, Cleanse and Extra Life** aren't in phase B's list. They should join phase B.
