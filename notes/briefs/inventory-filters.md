# Inventory: smaller filters with "Etched", the paper opens the etchings, no delete by accident (Eric, Dec 30)

Read `notes/briefs/rules-common.md` (this branch), `CLAUDE.md`, `docs/areas/shop.md`, `docs/rules/eric.md`, `docs/rules/writing.md`. Branch: your outcome branch, from main (bebc4b192 or newer). Picture:
`notes/briefs/pics/inventory-filters.png`. Code: `packages/app/src/screens/Crates.tsx` (the inventory's tiles, `HoldButton`, `DeleteDialog`, `ItemPreview`). `claude/etchings-in-game` changes this file too: keep your diff small there.

Eric: "All, Tradeable, Not tradeable: let's make those smaller, because we want to put a few more there. I want to put one that says Etched." "When I right-click it gives me the option to delete. That's way too easy … let's just disable it
for now. I'll figure out how we want to make it so you can delete stuff." "To see the etchings you click on the magnifying glass. You should make it so you can click on the little piece of paper too, and that pulls up the same page. I like
where it is."

1. **The second filter row** is small buttons, only as wide as their words, one row at every key size in six languages, with room for one or two more later: All, Tradeable, Not tradeable, Etched. Etched shows only items with an etching, in every
   tab, stacks included (a stack with one etched copy: see how the paper's mark decides today, and do the same). It shows wherever that account sees etchings (`TRACKERS`), and with no etched item an empty list says so in one short line, as the
   other filters do. Nothing moves when you switch. A finger can hit each: 40 px of room or more, even if the drawn button is smaller.
2. **The paper on a tile** opens the same pop-up as the magnifier. Its place and look stay. Its touch area doesn't take taps meant for wearing the item or for the magnifier.
3. **Deleting is off:** no right-click, no hold (it's the same on a phone), no key. One switch in the settings turns it back on; the dialog and the server's part stay. A right-click or a hold on an item then does nothing, and never wears it either.
   Take out every line that tells players they can hold or right-click to delete (hints, Handbook, tutorials, labels for screen readers), in six languages. Tests of the dialog run with the switch on, or go to the unit level: say each one, old → new.

Lane: targeted. Pictures at 390x844 and 1366x768 (whole screen), light and dark, on `stills/inventory-filters`; message the director when they're there. A note of at most 250 words, the area page true.
Deliver: the sha, `notes/pr-body-inventory-filters.md` (at most 40 lines, on this branch). Don't open a PR.
