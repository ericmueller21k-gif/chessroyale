## What changes for players
- **Your pawn is in Chess Town's bar** where the map icon was. A tap opens your inventory over the town, and Back returns you to the same spot (Eric, Jan 1). Turning the small map off and on is now a switch in Town settings.
- **Visit**: an online friend's row on the friends page has a Visit button by Invite. It is greyed until they are in Chess Town, and it puts you beside them (Eric, Jan 1).

## How
- The town's beats already tell the server where each pawn stands. A friends list now gets its friends' squares (`FriendEntry.at`), only while they are in the town. A friend who hides their online status is left out, as before.
- A tap on Visit asks where they are at that moment, then opens the town with `Stand.beside`. If they have left, a line says so and you stay on the page.
- The Holiday Dungeon's bar keeps its map button.

## Checks changed (old → new)
- town-desktop.spec: the bar's second button "Map" → "Inventory", in the same box at every size; its tap opens the inventory and comes back in the same spot.
- town-controls.spec: the map turned off and on by the bar's button → by Town settings' switch.
- global-chat.spec: the town's tools "Map turns off and on" → "Inventory opens over the town"; in a room, "Map" greyed → "Inventory" enabled.
- New: friends.spec "Visit", town-visit.test, town-here.test `placeOf`.

## Lane
Targeted. Both were looked at in every key size. `at` is an optional field that older apps ignore.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
