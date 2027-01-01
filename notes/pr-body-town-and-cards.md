## What changes for players
- **Your pawn is in Chess Town's bar** where the map icon was. A tap opens your inventory over the town, and Back returns you to the same spot (Eric, Jan 1). Turning the small map off and on is now a switch in Town settings.
- **Visit**: an online friend's row on the friends page has a Visit button by Invite. It is greyed until they are in Chess Town, and it puts you beside them (Eric, Jan 1).
- The first-time walkthrough's **Handbook** and **Play anywhere** steps are now small cards in the middle of the screen with pictures (Eric, Jan 1). Play anywhere shows a computer, a tablet and a phone, each saying HunChess, with a little movement.
- The Handbook step lights the Handbook in a computer's side menu (Settings on a phone, where the Handbook is).
- The "Your welcome crates" step is gone. The crates themselves stay.

## How
- The town's beats already tell the server where each pawn stands. A friends list now gets its friends' squares (`FriendEntry.at`), only while they are in the town. A friend who hides their online status is left out, as before.
- A tap on Visit asks where they are at that moment, then opens the town with `Stand.beside`. If they have left, a line says so and you stay on the page.
- The Holiday Dungeon's bar keeps its map button.

## Checks changed (old → new)
- town-desktop.spec: the bar's second button "Map" → "Inventory", in the same box at every size; its tap opens the inventory and comes back in the same spot.
- town-controls.spec: the map turned off and on by the bar's button → by Town settings' switch.
- global-chat.spec: the town's tools "Map turns off and on" → "Inventory opens over the town"; in a room, "Map" greyed → "Inventory" enabled.
- New: friends.spec "Visit", town-visit.test, town-here.test `placeOf`.
- walkthrough.spec: 13 slides → 12. The Handbook slide lit nothing → lights the Handbook (Settings on a phone).
- walkthrough.spec, box heights: Handbook 67/100 px, Play anywhere 83/120 px, crates 161 px (computer/phone) → the two picture cards at most 300 px, in the middle, whole on the screen and clear of what's lit.
- walkthrough.spec, "Tap anywhere": outside the box in gold on every slide → inside the card, in dark gold, on the two cards.
- no-english.test: the list of names kept in English gains the walkthrough picture's "HunChess".
- Removed with the crates slide: walkthrough.spec's two Welcome Crates and "Go to your inventory" checks; tutorial.test's "crate progress", its crate labels and "the last slide's Welcome Crates".

## Lane
Targeted. Everything was looked at in every key size. `at` is an optional field that older apps ignore.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
