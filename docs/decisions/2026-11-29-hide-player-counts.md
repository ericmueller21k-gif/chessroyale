# Hide every player count while the player base grows (Nov 29, 2026)

Eric, on the ladder's "SEASON 1 · 200 ranked players": "we want to scrub anywhere on the site right now that shows like number of
players like that while we're building a player base." One setting, `PLAYER_COUNTS.show` (off), hides, never deletes: the ladder's
"N ranked players" (the line reads "SEASON 1"), home's "N online" (`LIVE_LINE.showOnline` follows it) and the Colosseum's viewers
("2.1K", the drawn crowd's size; Turn N keeps the box). The server still sends the numbers. Kept, as a match's own counts or not a
head count: a lobby's seats ("3 of 64 in the lobby"), "5th of 100", "Classic · 64 players", "Few players online", friends online,
"N games played today" (Eric kept it Nov 28), the rank rules' "top 100", and the admin pages. No FAQ, town or public page shows one.

**And the 1 v 1 search's "Few players online" (Eric, Nov 29: "we don't want that"):** the bar and home's row say "Expanding search",
the stage's choice "Expanding the search" (Keep waiting, or a bot). It is true: the search's rating range widens with the wait
(`RANKED_1V1.match`, 10 a second up to 1,000).
