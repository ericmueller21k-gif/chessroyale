# The loading view (Dec 17, 2026)

Eric: "the HunChess logo, and underneath it 'Loading…', on any page as it's loading ... if it's one of the pages like in the locker that has
a set background, we keep the background." Not the town or its shops.

One component, `PageLoading`, sits where a menu page's content goes while it loads, after 200 ms (`FRONT_DOOR.loadingViewAfterMs`) so a fast
load never flashes it, with no background of its own. It replaces the one-off loading states listed on `docs/areas/hub.md`.

Calls: the public profile keeps its gray-bar layout (every part already in place, and its tests guard that); pop-ups (quests, coins) keep their
own lines.
