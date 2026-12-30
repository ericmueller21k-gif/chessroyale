# Locker → Inventory, and its own row in the left menu (Eric, Dec 30)

Read `rules-common.md` first. Branch `claude/inventory` from main (97fc64373 or newer). Eric's words: "we need to put on the left menu here,
inventory. And I feel like instead of calling it the locker, we should just call it the inventory … we're gonna have to change it everywhere,
but just fucking do it … and we should put a shortcut directly to it on the left menu, like right below shop and crates." He is awake and
wants it soon: get it done and send the sha.

1. **The word, everywhere a person reads it:** tabs, buttons ("Go to your inventory"), the 1 v 1 search's button and its label, crates,
   champions, etchings, welcome chest, tutorials and their characters' lines, shopkeepers and town lines, the Handbook, the internal handbook
   (its generator), legal pages, emails, server messages, `index.html`, admin pages, aria labels. "Your inventory", never "the inventory" for a
   player's own; read every sentence again after the swap, not a blind replace ("in your locker" → "in your inventory"). Fits wherever it's
   longer: nothing cut, moved or on a new line at the 8 sizes. **Five languages in the same PR:** de Inventar, es Inventario, fr Inventaire,
   pt-BR Inventário, ru Инвентарь, with the grammar around them right; update each `*.notes.md` word list.
2. **Code stays as it is:** file names, keys (`locker.*`), `/api/locker/*`, stored data, ledger names. New code says inventory. Current docs
   (`docs/areas`, CLAUDE.md's glossary-like uses, `docs/rules/eric.md` where it names the tab) say Inventory; history and old decision notes stay.
3. **The left menu (computers, and the sideways tablet):** a row "Inventory" right under "Shop & crates", with its own simple icon in the same
   line style and gold (a backpack or chest; not the bag), opening Shop & crates on the Inventory tab directly. Lit while that tab is open;
   "Shop & crates" is lit for the other three tabs. Over the town it opens like Shop & crates does. The menu gets one row taller: check
   900 x 700 and 1366 x 768 with everything in it (Settings at the bottom, admin rows, the quests' flame, all six languages). Back goes one
   screen back, as for any menu row. Phones have no left menu: nothing new there but the word.
4. **Seen in his screenshot, check on main:** in the locker's grid the etching mark (bronze, bottom left) covers the start of the purity number
   ("90.6%" read "0.6%" on the Tommy Gun) at 1920 wide. If main still does it, fix it so the number is whole at every size, with a check.
5. Guard files that name "Locker" (`home-layout.spec.ts` and others): this is Eric's own order, so change the word there and only the word; list
   every changed check old → new. `docs/decisions/2026-12-30-inventory.md`, short.

Checks: typecheck, all of packages/app/test, server and core tests; the specs that touch the shop, menu, crates and languages on both projects;
the key-size sheet of home, the shop's Inventory tab and the 1 v 1 search, looked at cell by cell, light and dark. PR body to
`notes/pr-body-inventory.md`. Pictures for Eric on `stills/inventory`: the whole computer page with the menu, and a phone's Inventory tab.
