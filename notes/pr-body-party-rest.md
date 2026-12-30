# Party tests, everything else: crowded town, private lobbies, invites

Played with 2 to 100 people. What a player sees:
- **A crowded town opens.** With 10 riders in it, 5.9 s (main: 25 s); with 33, 6 s (before the last ride fix its card was still up after 140 s). The card waits only for your own ride.
- **Rides in a crowd:** the 12 nearest different ones show besides yours, a friend's first; the rest walk (`TOWN_FEEL.ridersMost`). A leaver's pictures are now freed when they leave, not when the town closes.
- **Name tags:** nearer over farther, yours over all; one more than half covered fades. Never yours, an open card's, or anyone's with "Everyone" on.
- **A private lobby:** its list has one size, so nobody joining pushes the chat and Start down. A full one no longer says "+ 0 bots".
- **Start** goes back to the lobby's maker when they return before the match. A reload gave it to a friend for good. The scoring device goes back with it: nothing is being scored yet.
- **Invites** show in the Colosseum too, and a long name's line takes two lines.

**How likely is the ride cap?** 44 rides and 1 outfit exist, in 9 ordinary colors, and what the rider wears counts too, so nearly every rider differs. It's met when 13 or more differently dressed riders are in one town.

**Frame time** (slowed phone, 55 others, 3 runs each): main 7.4 to 7.6 ms, here 7.5 to 7.7 ms. All 6 of the town's `@perf` specs pass.

**Lane:** targeted. `lobby.ts` changes who hosts a private lobby before its match and stores one new optional field (`maker`) in the lobby's record. No D1, money, sign-in or protocol change.

**Checks changed or removed:** none removed. `lobby-chat.spec.ts`, "a private lobby: chat while you wait for the host": one player → a second joins, and the chat and Start must not move.
**New checks:** `town-ride-seats`, `town-rides-line`, `town-tags-crowd`, `world-engine` (labels in a crowd), `lobby.test.ts` (the maker keeps Start, 5), `colosseum.spec.ts` (an invite). `town-tags.spec.ts` and `town-tags.test.ts` are as on main.

Eric sees the tags before this goes live: stills 1 to 5 on `stills/party-rest`.
Decision: `docs/decisions/2026-12-30-crowded-town.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRtFFUWaarn4jtJqCwK
