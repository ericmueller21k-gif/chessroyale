# The Item Forger quest and the Forge Crate (Dec 17, scoresheets part 4)

Eric (Dec 16 late): "Item Forger" (Play 5 games) gives a Forge and the Forge Crate, no coins; the crate's item is never tradeable.
Brief: `notes/briefs/scoresheets-build-4.md`. Behind `TRACKERS.enabled` (admins only while it's off).

Calls made here:
- **Its own row** (`quests.period` 'once', id from a hash of the account), dealt on the quests' read where scoresheets are open, so every
  account (today's testers too) gets it once. It stays when done, so it's never dealt again; shown until its XP day ends.
- **One op pays it all** (XP, the Forge with its tier rolled then, the Forge Crate), guarded on the account having no Forge Crate.
- **The crate's pool:** the Mythic Crate's list (every crate Legendary and Mythic) minus rides and its secret prize, the Banana Suit,
  which stays the Mythic Crate's secret. 7 items today.
- **The pop-up** shows on home after the quests card closes (so the card shows the quest finishing first), or by itself as the visit's
  one pop-up. Go there opens Chess Town and walks you in at the town shop's door (its card's Go in), where the walrus works.
- **The Forge Crate's art** is its own (the Mythic Crate's shape in forge iron, a sword and "FORGE"), not the mockup's stand-in, which
  read "MYTHIC".
- **Crates tab:** its row shows only while you hold it (it's one per account, so no greyed row afterward).
