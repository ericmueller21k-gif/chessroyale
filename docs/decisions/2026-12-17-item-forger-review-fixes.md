# The Item Forger's review fixes (Dec 17, the review of #1444)

- **The quests card fits** with four rows (every new account's) at every key size: the reward's "Forge Crate" captioned "Crate" (it
  wrapped the row at 360 px), the short-screen step raised from 760 to 800 px, and a tighter step at 680 px (gaps, row padding, the
  reward's crate). The steps read the card's own box (`.qo-back`, a size container), not the window: a tablet across lays its page out
  1024 tall in a 768 px frame, so `@media (max-height: 800px)` never matched there. Five rows may still scroll on phones up to 844 tall.
- **Scoresheets switched off hide its row** (its count goes on); **the test switch refuses `item-forger`** once the account has its crate.
- **Accepted (the director's calls):** two pop-ups in one home visit (the quests card, then "Quest complete!"): Eric asked for the finish
  pop-up and it follows the card the player opened. A free Forge farmed through throwaway accounts: one per account, 5 games each, and the
  30-day forged wait on trades. The end toast keeps no art row.
