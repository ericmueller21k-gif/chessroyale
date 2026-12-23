# The Welcome Chest and the locker walk: the script (draft 1, Dec 23)

Branch `claude/tutorial-chest`. Words in `{braces}` come from the settings or from what the chest gave; an example is beside each.

**Before the walk: opening the chest.** The end card of the fifth part you finish has "Open your Welcome Chest". It opens the chest's own page,
built as every crate's page is: the gold and black chest, "Not tradeable", ▶ Open, and What's inside with the chance of every item, slot by slot.
Open shows the items as six reveal cards, one after another, each with "▶ Next" (the Forge Crate's way: no spin, as the Outfit and Board
cards have one possible item each). After the last card the walk starts. An unopened chest waits under Ready to open in the Crates tab.

**The walk's screen** is the real locker (`LockerPanel`, under the shop's own four tabs) holding the {6} new items and your real pawn. What
you put on in the walk is really on afterwards. An admin opening `/?tutorial=chest` without a chest sees sample items, and nothing is saved.

| Step | On screen | Lit | What he says | What you do |
| --- | --- | --- | --- | --- |
| `beam` | the short beam on your pawn | your pawn | "You just got {6} new things. Let me show you where they are." | tap |
| `locker` | the locker | the items | "This is your locker, and here are your new items. Anything you get from a crate comes here too." | tap |
| `slots` | same | the tabs: All, Head, Face and the rest | "Every item has its own place. You can wear one on your head, one on your face, and so on." | tap |
| `wear` | same | the new head item | "Let's try one on. Tap your {Party Hat}." | tap it |
| `worn` | your pawn wears it | your pawn's picture | "There's your pawn wearing it. Other players see it too when you play." | tap |
| `off` | same | the same item, "Worn" on it | "Tap an item again whenever you want to take it off." | tap |
| `keep` | same | the "Not tradeable" filter | "These {6} can't be traded, so they're yours to keep. This button shows everything that can't be traded." | tap |
| `find` | same | the Locker tab | "To come back here, open Shop & crates from the menu and tap Locker." | tap |
| the kit's end | | | | back to where you were |

**Length:** 8 boxes, about 120 words: about 35 seconds of reading at 200 words a minute, and about 50 seconds in all with the beam and taps.

**If you already wear an outfit** it hides every other item, so `wear` lights the chest's outfit instead of the head item.

## Checked against the code
- "Other players see it": a look goes to the others in votes, the cut screen, the town and your profile. The board's pieces don't change.
- "Shop & crates" is the menu's own label (`menu.shop`), read from it; Locker is that page's last tab.
- The odds: each slot rolls the usual tiers ({40} Common, {26} Uncommon, {18} Rare, {14} Epic, and Transcendent's {2} split {80}/{20}
  into Legendary and Mythic), over the tiers that slot has. The items are the Beta and Winter crates'. The Spring Crate's are left out: the
  Handbook says they come from no other crate (Eric, Dec 17).

## Questions for the director
1. **Outfit and Board have one item each in the whole game**, so every account that finishes would own a **Banana Suit** (the Mythic Crate's secret, 2%) and
   **Santa's Board** (from Santa's crate only, 5%). I build all six as the brief says. `WELCOME_CHEST.slots` in the settings drops either one
   with one word. Both would be marked "Not tradeable".
2. **Four small things from the kit's helper:** the id `chest` beside `sample` in `TutorialId` and `PARTS` (in no list, not counted in the
   five); a part that ends without the end card (`TutorialPart.plainEnd`), as "Finish later" means nothing here; the skip's
   question without "You can play it any time from the bottom of Settings", unless the checklist lists the walk; and a place on the fifth end card and
   the checklist for my button, `<WelcomeChestButton />`.
3. **The progress table's name and shape,** or one function from the kit: "has this account finished all five", as an SQL condition for my op.
