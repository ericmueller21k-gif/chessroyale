# Inventory: smaller filters with Etched, the paper opens the etchings, deleting off

**What changes for players**
- The inventory's second row is small buttons, as wide as their words, from the left under the tabs: All, Tradeable, Not tradeable and Etched. It
  stays one row at every key size in all six languages, with room for one more on a 360 px phone. Each has at least 40 px for a finger.
- **Etched** shows only items with an etching, in every tab that lists items. It shows only to accounts that see etchings (admins while
  `TRACKERS.enabled` is off). An etched copy never stacks, so it always shows as its own tile, as the paper's mark already does.
- The paper on a tile opens the magnifier's pop-up. It looks the same and stays where it was.
- Deleting is off (`INVENTORY.deleting: false` in settings.ts). A right-click, a hold or a key on an item does nothing and never wears it. The
  dialog and `/api/locker/delete` stay, and the switch brings everything back.

**New text, in six languages:** "Etched"; "Nothing here has an etching."; for screen readers, "Etchings on {item}".
**Text gone:** "Hold to delete." in each tile's screen-reader label (it comes back with the switch). No hint, Handbook page or tutorial
mentioned deleting an item.

**Also:** Enter or Space right after a right-click on a tile now wears the item. It was swallowed once before.

**Checks** (old → new: nothing removed or loosened; no test opened the delete dialog before, so none had to move)
- `e2e/shop.spec.ts`, "a copy that never trades…": only added to. Etched shows only the etched item, an empty tab says so, the row doesn't
  move, the paper opens the pop-up and wears nothing, and its tap area is clear of the magnifier and the picture's middle.
- `e2e/shop.spec.ts`, new: "an item in the inventory can't be deleted by a right-click, a hold or a key…".
- `e2e/shop.spec.ts`, new: "the inventory's small filter row…" (8 key sizes, 6 languages).

**Test results** (on c4286e177): typecheck clean. Unit (app, server, core): 10,348 pass, 1 timed out: `sign-up.test.ts`, "one answer for a wrong
name…". It isn't from this change: it hashes passwords for 4 to 5.4 s on this machine with main's code too, against a 5 s limit, and passes
with a longer one. e2e: 25 phone tests that touch the inventory passed on the first version; after the row moved left, its own test, the
never-trades test, the etching mark's and the Locker's language guard passed again (all but the never-trades one with GitHub's letters).

**Lane:** targeted. Pictures: branch `stills/inventory-filters`, with a sheet of every key size and one of the six languages.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRto8NJmW7xqNHj9Wnn
