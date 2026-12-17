# Tower shop v2, phase A: the shop's rules (Dec 7)

Eric's approved design: [tower-shop-v2.md](../ideas/tower-shop-v2.md). Calls made building it and after its review (#1316):

1. **Unbuilt items never show.** A new player's counter holds only the Extra Pawn until phase B; the refresh greys "No new items" while
   nothing new is left.
2. **The odds' floor is kept with the roll** (`tower_shop.floor`): the floor you play next as a floor ends, else 1. A replaced climb or
   a party's START never re-deals it.
3. **The roll moves in the floor's end's own batch.**
4. **The refresh fills from the first three** when fewer than six items can show.
5. **Selling pays half today's price** (what each cost isn't kept).
6. **While a floor of yours is under way, nothing is sold and no other floor of yours begins.** A host's party names every guest on its
   fight (`with`), carrying items or not, so this holds for them and their counters move with its end. A partial index keeps it cheap.
7. **Items go in cheapest first,** since buy times aren't kept.
8. **Fair play records one item a floor** until phase C.
9. **A floor begun before this deploy** loses its free leave's give-back (fine pre-launch).
10. **Slow Start, Cleanse and Extra Life** should join phase B.
11. **Left for the director:** a party's START doesn't check its members' solo floors under way, so their items can go into both.
    Refusing would stall a party over an abandoned floor.
