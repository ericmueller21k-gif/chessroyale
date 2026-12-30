# The locker is the Inventory, with its own row in the left menu (Dec 30)

Eric: "instead of calling it the locker, we should just call it the inventory … and we should put a shortcut directly to it on the left menu,
like right below shop and crates."

- Every text a player reads says Inventory, in all six languages. Code, keys, `/api/locker/*` and stored data keep "locker".
- The menu's Inventory row opens the shop's page on that tab, over the town too. It's lit on that tab, Shop & crates on the other three.
  Moving between the two rows is a tab change on one page, so Back still goes to the page before.
- Twelve rows of 48 px need a window 751 px high, so a shorter one gets 40 px rows, in a game too.
- The etching mark moved from the tile's bottom corner, where it covered the purity, to the picture's left.
- A trade's warning says the items move to their new owners ("new inventories" read badly).
