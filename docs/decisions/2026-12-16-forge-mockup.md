# The walrus's Forge: the mockup's calls (Dec 16; mockup only, branch claude/forge-mockup, stills on stills/forge-mockup)

Eric, Dec 16: "add a blacksmith walrus with a hammer and an anvil/fire oven thing etc and a welder mask etc. he forges these onto items".
The design is notes/briefs/item-trackers.md, "THE DESIGN NOW". Calls this mockup made, for Eric to change:

- **Where:** the seasonal stall's corner (back right). The God King's stand stays "Coming soon". The forge (`pawnshop-art.ts` `forge`) is
  a brick hearth with an arched fire (four frames, flickering light), an iron hood with a FORGE plate and a chimney. The walrus is the
  room's second keeper (the Battle Tower seal's way: `TOWN_SHOP.aside`), at the room's own pixel size like the polar bear, his anvil in
  his sprite (`characters/sidekicks/walrus.ts`). The Party Hat shopper moved a row nearer, out from before the anvil.
- **His card is the buy window:** "Forge", his line, one button (Forge, 500 coins; greyed under 500), the four odds (each with how many
  etchings it holds and one example, a "taken with" where it has them), and which items can be forged.
- **The flow, in Eric's order (his words of Dec 16 night):** (1) the sword: the rank-up's window and light (RankUp.tsx's `ru-*` classes,
  reused as they are) with a dull black-gray sword in the emblem's place, three lightning strikes (the God King's bolt sound), the light
  building, the burst, and the sword in its tier's color ("GOLD FORGE"; Transcendent's blade a shining prism). A line says a closed one
  waits in your inventory as a "Gold Forge". (2) Your items on the crate opening's layer: forgeable ones lit, the rest greyed in place
  with why ("Welcome items can't be forged", "Can't be forged"); on a full item, "Pick one to replace". (3) The sword, point down, comes
  down on the item on an anvil (the Stranger's clang, sparks, a flash), the light and the tier's sting (Silver uses Rare's, Gold
  Legendary's, Platinum Mythic's), then the crate's reveal card names it: "Gold · Rooks taken with a knight".
- **"Taken with" etchings:** the mark is the piece that took (light) × the piece taken (dark), as the other "captures" marks are drawn.
- **Tier colors:** Silver, Gold, Platinum (pale teal), Transcendent (a violet, cyan and gold prism), each a small gem by the etching.
- **Slots:** the crate etching counts as a slot but goes past the limit, so crate + 2 singles reads 3/3 and crate + a Transcendent 4/3.
  It carries an "In game" chip: it's the one shown in matches. It can't be picked to replace.
- **The 1 v 1 pop:** in the player's own strip, beside the clock (over the rank pill for ~3.6 s), never over the board or the start of
  the name. A tap on a player's pawn opens a small card by their strip with the item and its crate etching.
- **The end page:** one underlined line, "Item scoresheets ›", at the foot of the quest box; its popup lists each worn item, its
  etchings and this game's +N. (It replaces the Scoresheet mockup's row.)
- **The first quest:** home's quests card titled "Your First Quest", one row ("Play 5 games", 3/5) with its four rewards drawn as a quest's
  (+250 XP, 300 coins, a Forge as the dull sword, the Starter Crate). Its finish pop-up lists them, says "Take your Forge to the blacksmith
  in the town shop." and has "Go there" and "Later". The Starter Crate's art is a stand-in (the Mythic Crate's); its reveal is the
  crate's reveal card with "Not tradeable", no spin.
