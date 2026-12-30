# Review: Bramble's two rides (`claude/bramble-rides`, 57bcd811)

Read `notes/briefs/rules-common.md` first. You review; you change and push nothing. Don't wait on CI. PR text: `notes/pr-body-bramble-rides.md`.
What it is: his boss crate's Transcendent spin (2%) now holds two rides: the Honey Wand 1.6% and the Circus Unicycle 0.4%. A boss crate can
have a list of rides with shares. The full lane, because it's odds and stored items.
Look hardest at:
1. **Odds.** Work them out yourself from the code (not the author's test): his crate, every other crate, the bonus item, the boss crates' key and
   token paths, the reel's own look before it lands. What's shown on the crate's page must equal what is rolled, everywhere it's shown (crate page,
   tap for odds, Handbook, the server's own list, all six languages).
2. **His crate only.** The unicycle can't come from the Weekly Cup, Welcome Crate, Welcome Chest, Forge Crate, tutorial crates, Claus or Mythic
   Crate, the claw machine, seal shop, quests, or an admin-only path that a player can reach. He is still for admins only: no player can see
   it named or get it before he opens.
3. **A crate opened across the deploy** (the old page, the new server; an item id the old app doesn't know): nothing lost, no crash.
4. Trading, the locker's filters, item return, "Download my data", 12 colors and purity, etchings on it.
5. The two sounds: loaded only when needed, off with sounds off, stop when you stop or leave.
6. Tests changed old → new: each still guards what it did (`shop.spec.ts`'s "each equally likely" → "each color equally likely").
Prove a finding by making it happen where you can. About 45 minutes. Report by message: blockers, small, checked and fine, not checked.
