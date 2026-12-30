# Etchings: the blacksmith does the work, one word everywhere, and a first etching with no dead ends

Etchings, part A. Still admins only: `TRACKERS.enabled` stays false. Prices, odds, slots, etching ids and server rules are unchanged.

**What changes for players**
- **The first etching:** "Quest complete!" says the two steps in order and opens the Forge Crate right there. The crate's card has "To the blacksmith" across the top, with Wear and Done under it (opened from the Shop too), which walks you in and up to him, and his window opens by itself. With nothing to etch, his picker says why and opens the crate there. If the crate's answer is lost, Try again shows the same item, and "Quest complete!" stays due until you've seen it. Opening the crate from the Shop or his picker settles it too.
- **He does the work:** the sword's moment is gone. The walrus hammers your item on his own anvil (three strikes, a line of his in a bubble over his head, new sounds quieter than a move), and the tier and the etching show together on the last strike. "Wear it" is on that screen.
- **Before you pay:** his window says in one sentence what an etching does, shows an example, and says how many of your items can be etched (the kinds he etches, while he isn't open to you), what counts and the 30 days without trades. Each is one line on a 390 px phone, in all six languages.
- **One word:** "etching" replaces scoresheet and Forge in everything players read, in six languages. "Forge" stays on his hearth's sign and in "Forge Crate"; the quest is still "Item Forger". "Rook captures" is now "Captures with a rook", so it no longer reads like "Rooks taken".
- **A slow or lost answer:** nothing closes or changes the picker while an etch is under way, and the last screen always shows and wears the item that was really etched.
- **Back and scrolling:** a long picker scrolls by finger and wheel. In town, the phone's back gesture over any crate or champion opening is its Done or Later, or nothing yet; it no longer opens "Leave Chess Town?" under it. Back also closes the blacksmith's window, the end page's "Item etchings" window, the 1 v 1's pawn card and the Forge Crate's opening.
- **Small looks:** the quest card's word clears the sword, the quest rewards have no hole, etching names line up, a few items sit in the middle of the picker, and your pawn stops one square short of the walrus.

**New texts (English)**
- Window: "I'll etch a counter onto your item. It counts one thing you do in your games." · "5 of your items can be etched." · "It counts online games while you wear it." · "You can't trade the item for 30 days afterward." · "Etch an item" · "Counts 3 things, like Queen's Guard" · a lost buy: "We couldn't reach the server. Tap Etch an item to try again."
- Picker: "New etching" · "If you tap Later, the blacksmith keeps it for you." · "You don't have an item to etch yet." · "Your Forge Crate has one inside." · "Open the crate" · "Try again" · "Etch it" · "Replace and etch"
- Hammering: "Hold still, this won't hurt a bit." · "Mind the sparks." · "One more good hit."
- Last screen: "It starts at 0 and counts online games with other people." · "Wear it" · "Wearing it"
- Quest and crate: "Open the crate for an item you can etch." · "Take the item to the blacksmith in the town shop." · "To the blacksmith" · "From your Forge Crate. The blacksmith in the town shop can etch it."
- Everything else swaps the word only (refusals, trades, the Locker, the 1 v 1, settings, the Handbook).

**Changed checks, old to new**
- `shop.spec.ts` (it also guards Eric's rules; this check is a tile's label): "with a scoresheet" to "with an etching".
- `scoresheets.spec.ts`: the sword's moment is no longer checked, since it's gone. The buy test now also checks Later and Use, an answer lost twice, Wear it and a replace. It also checks his window while he isn't open. New: "the picker" (60 items, a slow etch, Back). The first-etching and 1 v 1 tests check Back too; the 1 v 1 now plays on to an end page. The Item Forger test closes its pop-up with Later; the walk to the shop moved to the new first-etching test. The row test skips "In game" where a name takes two rows, because it's hidden there.
- `crate-banner.spec.ts`, every etching's name whole on the reveal card: 320 × 568, 360 × 640, 390 × 844, 420 × 800, 440 × 786 and 1886 × 959 to the 8 `KEY_SIZES`, read from `key-sizes.json` (only the real sizes are built: Eric, Dec 29). It now also checks "In game" beside the longest name. The old sizes pass too: this branch had taken 18 px from the name, and it has them back.
- `perf.spec.ts`: the sword's part is gone; his hammering is measured on the same budget. `languages-coins.spec.ts`: three screens added (nothing to etch, the hammering, the crate's item).
- `shop-words.test.ts`: his window's line about which items is no longer compared with the server's longer refusal. `handbook.test.ts`, `trade-confirm.test.ts`, `quests.test.ts`: new words only.
- New: `walrus.test.ts` (each sound under a move's loudness; his three strikes).

**Tested here:** typecheck; every unit test folder; the etching, Focus mode and champion opening specs on phone and computer; the languages guard on the etching screens; the hammering on a slowed phone (p95 16.8 ms, no dropped frames). The full e2e suite hasn't run: CI starts with this PR. **Lane: full** (`full-e2e` label, a fresh reviewer). Stills and the 8 sizes, light and dark: branch `stills/etchings-blacksmith`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu5gXRUCcv2ESVPnhj
