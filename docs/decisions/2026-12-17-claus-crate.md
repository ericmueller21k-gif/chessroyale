# The Claus Crate, Santa's prize (Dec 17, 2026)

**Eric:** "a prize for Santa is it's a crate, limit 1 per account ... it won't show up in like your unowned crates ... the sleigh 10%,
a mythic 20%, and then 70% it's a legendary item."

**What changed.** `claus-1`, "Claus Crate": Santa's Sleigh 10, a Mythic 20, a Legendary 70 (tube 35, cane 35, crown 10, sled 10,
sleigh 10; `CLAUS_CRATE_ODDS`). Santa's Sleigh is a new Mythic ride, `only: "claus-1"`. `grantClausCrate` (server locker.ts) keys its
ledger op by the account, so it grants once ever; the dungeon's server-refereed Santa win will call it. Details: docs/areas/shop.md.

**Calls made.** No key, like the other won prizes; it still rolls the bonus crate. Listed only while held, never sold, and its items
never trade (`TRADES.lockedCrates`), so a farm of accounts can't pool sleighs. The sleigh takes the rolled color (Eric may want it
always red).
