# The Claus Crate, Santa's prize (Dec 17, 2026)

**Eric:** "a prize for Santa is it's a crate, limit 1 per account ... it won't show up in like your unowned crates ... the sleigh 10%,
a mythic 20%, and then 70% it's a legendary item."

**What changed.** `claus-1`, "Claus Crate": Santa's Sleigh 10, a Mythic 20, a Legendary 70 (`CLAUS_CRATE_ODDS`). Santa's Sleigh is a new Mythic ride, `only: "claus-1"`. `grantClausCrate` (server locker.ts) keys its
ledger op by the account, so it grants once ever; the dungeon's server-refereed Santa win will call it.

**Calls made.** No key, like the other won prizes; it still rolls the bonus crate. Listed only while held, never sold, and its items
never trade (`TRADES.lockedCrates`), so a farm of accounts can't pool sleighs.

**Eric, Dec 18:** "Keep it always red but the ski thing at the bottom can change color and the gold accent." Runners and trim take
the roll: gold for Red or Yellow, Midnight a shade lighter.

**After the review (Dec 18).** "Not tradeable" shows on its row, page and reveal through one core helper,
`neverTrades`. Its row says "You have 1 · No key needed" in place of the item count.
A retry of the same win answers `granted: true` (its ledger row's match), any other match `false`. Left for the Holiday Dungeon's wiring PR:
whether a guest's win grants it, and that the opening's bonus crate (a series or boss crate) gives tradeable items as every bonus does.
