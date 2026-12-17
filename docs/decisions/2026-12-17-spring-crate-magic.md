# Spring Crate #1: the magician and the garden (Dec 17, 2026)

Eric: the staff is "like the candy cane", reusing its twirl; black with "the tips one rolled color" and "the light that swirls
around it another"; the hose has "occasionally a tiny squirt", kept cheap.

- **Magician's Staff** (Mythic, weapon): the cane's strand code now serves both (`strandRound`, `strandParts` in Items.tsx) with the
  same CSS. Tips take the first color, the light the second.
- **Rabbit in a Hat** (Legendary, head; my pick): a black top hat, band and lining in its color. The rabbit ducks and pops up every 7 s.
- **Puddles' Watering Hose** (Mythic, weapon): nozzle first color, hose second. Three drops squirt every 8 s.
- The skeleton's other slots: Bow Tie (Common, face), Sun Hat (Uncommon, head), Card Fan (Rare, weapon), Magician's Cape and
  Garden Overalls (Epic skins, two colors each). The overalls replace the placeholder gnome, whose own hat would clash with head items.
- All three animated items play in Chess Town from frames painted once (`TOWN_ITEM_FRAMES`). Frame times worn matched the
  no-item baseline in the helper's container (median 50 to 52 ms against 51 ms).
