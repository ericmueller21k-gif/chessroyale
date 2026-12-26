Finishing all five tutorials now gives a better chest (Eric, Dec 26). Admins only until the tutorials are out. Full lane (odds and what accounts own).

**For players**
- One of the four items is always Legendary or Mythic. It's rolled first (80/20, then each item of that tier as likely over every slot). The other slots roll as before, so more than one can come.
- A random champion in a random color comes too. It's never one you have and can never be traded. The Welcome Champion Capsule stays a separate gift. With every champion owned, the chest gives the items alone.
- The page says one item is always Legendary or Mythic, shows each item's exact chance with that counted, and has a champion row that opens the capsule's odds window.
- The cards count the champion ("1 of 5"). He comes last, with the capsule's opening, then the locker walk starts.
- Two of the walk's lines now say "items", so they stay true with a champion.

**How**
- Items and champion are legs of the chest's one ledger op: all or nothing, once per account ever. A retry or a second tab answers the same ones. If a buy takes that champion at the same moment, he rolls again.
- `WELCOME_CHEST.sureItem` and `WELCOME_CHEST.champion` turn each part off. No schema change.
- The odds window moved from ChampionsTab.tsx to its own file, unchanged.
- Belgium is unchanged: the chest and the capsule are free and open there.

**Independent review:** no bugs found in the roll, the ledger op or the screens. Every item's chance worked out again from the raw data matches the page. Three gaps in the tests closed.

**Changed checks (old → new)**
- core welcome-chest: 20,000 chests against each slot's own odds → 30,000 against `chestChance`, and none without a Legendary or Mythic. New: the sure item's odds, both switches.
- server welcome-chest: three tabs and a reopened chest answer the items → the items and the same champion. Deleting the account leaves no items → no items or champions. New: never one you own and never tradeable, everything owned, a buy at the same moment, an unearned chest gives no champion.
- e2e welcome-chest: "n of 4", the last card's button "Go to your locker" → "n of 5", "Next", then the champion. New: a Legendary or Mythic among the cards; the page and its odds window at every key size; every champion owned; the plain window.
- account-hunt's chest action counts the champion. languages-shop's chest scene also covers the champions' words (only added). areas.json: the odds window and the champion's opening run the chest's spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
