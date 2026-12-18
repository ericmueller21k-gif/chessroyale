# The Claus Crate, Santa's prize (Dec 17, 2026)

**Eric:** "a prize for Santa is it's a crate, limit 1 per account ... it won't show up in like your unowned crates. It just shows up if you
beat him, and then it'll show in your inventory ... Mr. Claus crate ... the sleigh 10%, a mythic 20%, and then 70% it's a legendary item."

**What it is.** `claus-1`, "Claus Crate" (core `CLAUS_CRATE`, odds in `CLAUS_CRATE_ODDS`): every opening is a Transcendent spin, Santa's
Sleigh 10%, a Mythic 20%, a Legendary 70%, each tier shared evenly. Its items: the Winter Crate's Legendary and Mythic ones (Gift-Wrap Tube,
Candy Cane, Fire & Ice Crown), the Candy Cane Sled (the only other Christmas Legendary or Mythic item) and the sleigh. So: tube 35, cane 35,
crown 10, sled 10, sleigh 10. **Santa's Sleigh** is a new Mythic ride, the sled's rig drawn as Santa's sleigh (its body the item's color),
sounding as the sled; `only: "claus-1"` keeps it out of every other crate and pool (no HunChess colorway, no cup chest, no Mythic or Forge Crate).

**Granted once, by the server.** `grantClausCrate(sql, user, matchId)` (server locker.ts) keys its ledger op by the account alone, so the
ledger's primary key lets it in once ever, whatever the retries, races or later wins. No route calls it: the Holiday Dungeon's server-refereed
Santa win will, after its fair-play check. No migration: the crate is held in `series_crates` as the Mythic Crate is.

**Calls made.** It opens with no key (`keyless`), as the other won prizes do (Welcome, Forge, Cup chest); it still rolls the bonus crate,
as every crate opening does. It's listed only while held (never under "Show unowned"), sold nowhere, and its items never trade
(`TRADES.lockedCrates`) so a farm of accounts can't pool sleighs. Admins' "+5 crates" gives it for testing and never counts as the prize.
