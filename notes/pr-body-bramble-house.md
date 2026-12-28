# Bramble's Honey Tree: his home in Chess Town, his shop, his crate and the Honey Wand

Bramble has a home in Chess Town, built from the drawings Eric picked. Only admins see it until Bramble opens to players.

**What changes on screen (admins)**
- **The tree:** a hollow honey tree with a round door and lit windows, on Meadow Street columns 45 to 48. Bramble rests to the right of the door, so the sign shows.
- **The room:** the inside of the tree, with the counter, shelves, table and stools where Eric saw them. The bee in the bow tie is the Shopkeeper.
- **The challenge:** Bramble sits down at the stump table and says "Sit down, friend. Sorry about the sticky chair."
- **Bramble's Boss Crate:** every boss crate's price and odds, with the Honey Wand as its only Mythic. His token has its own picture.
- **The Honey Wand:** ridden on its handle like a broom. The handle takes the item's color, and it borrows the Magic Carpet's sound.

**For Eric to know**
- One street lamp, at (44, 7), is gone. It stood in front of the tree, and the squares beside it are in front of the tree or Hollow Peak.
- On a computer, the chat box covers the Shopkeeper as you walk in, so a click on the bee from the door lands on the chat. Babur's and Moo & Moon's shops on main have the same problem. It isn't changed here.

**Changed checks, old to new**
- `town-bake`: Bramble's exception is removed, so his home must be baked like the others.
- `town-fixed` (twice), `town-north-edge` (twice), `town-street` (three times, and one test's name): 21 homes to 22. The lamp rule is unchanged.
- `town-bots`: 30 sidekick files to 31.
- `town-chat`: Bramble is left out of the bosses who talk in the town, as Birdie and Chandy are.
- `town-rides`, `shop-room`, `boss-challenge`, `intro-timeline`, `shop-talk-front`, core `crates` and server `boss-tokens`: Bramble or the Honey Wand is added to their lists.
- `profile.spec.ts`, an admin's rides: 42 to 44, for the Honey Wand and its HunChess colorway.
- **New**, in `e2e/boss-challenge.spec.ts`: Bramble's challenge from the town to the battle, with the line and the attack.
- **New**, in `e2e/shop.spec.ts`: in at the tree's door, the bee sells the crate with the Honey Wand first, at the right price, with the counter's crate as its picture.

**Tested**
- The typecheck, all of `packages/app/test`, and the core and server crate, token and permission tests: 5,599 passed, 4 skipped.
- e2e on phone and computer: the crate check, Birdie's crate and `town-fixed`. On the phone: the challenge and the ride count.
- After the review's fixes: the typecheck, the unit tests those fixes touch, and the challenge and ride count again.
- Looked at: the town by day and night, the room, the challenge, the crate card, the locker, and the ride in four directions and at each end of the zoom. The town, room and crate card were also checked at all eight key sizes.

Stills: branch `stills/bramble-house`. Decision: `docs/decisions/2026-12-28-bramble-home.md`.
