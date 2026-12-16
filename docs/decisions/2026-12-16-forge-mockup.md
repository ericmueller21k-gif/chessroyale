# The walrus's Forge: the mockup's calls (Dec 16; mockup only, branch claude/forge-mockup, stills on stills/forge-mockup)

Eric, Dec 16: "add a blacksmith walrus with a hammer and an anvil/fire oven thing etc and a welder mask etc. he forges these onto items".
The design is notes/briefs/item-trackers.md, "THE DESIGN NOW". Calls this mockup made, for Eric to change:

- **Where:** the seasonal stall's corner (back right). The God King's stand stays "Coming soon". The forge (`pawnshop-art.ts` `forge`) is
  a brick hearth with an arched fire (four frames, flickering light), an iron hood with a FORGE plate and a chimney. The walrus is the
  room's second keeper (the Battle Tower seal's way: `TOWN_SHOP.aside`), at the room's own pixel size like the polar bear, his anvil in
  his sprite (`characters/sidekicks/walrus.ts`). The Party Hat shopper moved a row nearer, out from before the anvil.
- **His card is the buy window:** "Forge", his line, one button (Forge, 500 coins; greyed under 500), the four odds, and which items can
  be forged. Forging opens the crate opening's layer: your items (the forgeable lit, the rest greyed in place, "Can't be forged"), the
  overwrite step on a full item, the forge moment and the reveal (the crate's reveal card, its head "GOLD ETCHING").
- **The forge moment** (2.9 s): three hammer strikes, each with a clang (the Stranger's) and sparks, a glow in the tier's color growing,
  then the tier's rays and the crate's tier sting (Silver uses Rare's, Gold Legendary's, Platinum Mythic's, Transcendent its own).
- **Tier colors:** Silver, Gold, Platinum (pale teal), Transcendent (a violet, cyan and gold prism), each a small gem by the etching.
- **Slots:** the crate etching counts as a slot but goes past the limit, so crate + 2 singles reads 3/3 and crate + a Transcendent 4/3.
  It carries an "In game" chip: it's the one shown in matches. It can't be picked to replace.
- **The 1 v 1 pop:** in the player's own strip, beside the clock (over the rank pill for ~3.6 s), never over the board or the start of
  the name. A tap on a player's pawn opens a small card by their strip with the item and its crate etching.
- **The end page:** one underlined line, "Item scoresheets ›", at the foot of the quest box; its popup lists each worn item, its
  etchings and this game's +N. (It replaces the Scoresheet mockup's row.)
