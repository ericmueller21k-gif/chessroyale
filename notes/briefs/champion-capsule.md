# Brief: the Welcome Champion Capsule (Eric, Dec 21)

Full lane (`full-e2e`, a review after). Branch `claude/champion-capsule` from `claude/champion-shop` (its tables, roll and wear), merged after it. Read rules-common.md,
wave-dec21.md, champion-shop.md, champion-tab.md, champion-reveal.md, docs/areas/shop.md ("The HunChess Welcome Crate"), docs/rules/writing.md.

Eric: add to the new account's welcome "a random champion capsule that is a non-tradable, because ... account farming ... ideally on that same page ... at the
top ... make it clear like, hey, you can open one, but this one is a non-tradable ... the same flag other non-tradable items do."

**Director's calls**
- **One free capsule per account, ever**, beside the first Welcome Crate: given on the first visit, opens at level 5 (`WELCOME_GIFT.openLevel`). Accounts from before get
  one too. Guests, bots and residents never. Copy welcome.ts's way: a row keyed by the account, granted and opened by the server only, each once, a retry
  answering the same champion. Its own table; the champion lands in `champions` through the ledger with `no_trade` 1.
- **What's in it:** the shop's own roll and odds (`rollChampion`, `SHOP.champions.roll`, `CHROMAS`). While that list is empty, nobody sees or gets a capsule.
- **Where:** the top of the Champions tab, above the buy button, its own card: a small hollow-pawn capsule, "Welcome Champion Capsule", "Free, one per account", the
  usual "Not tradeable" tag, and its state: greyed with a padlock, "Reach level 5 to open" and the level meter, or "Open". Tapping it says plainly that the champion
  inside can be used but never traded. Once opened and seen, the card goes, as the Welcome Crate's row does (Eric's exception); nothing else on the page moves while
  you're looking at it. Buying stays the page's one buy button, below.
- **Opening:** the big-pawn reveal (`ChampionOpen`), with "Not tradeable" under the chance.
- **Afterward:** the same "Not tradeable" ribbon on him in the locker, and `tradeable`'s path refuses him on the server (champions can't be traded at all yet: whatever
  comes must ask).
- **Telling them:** the first Welcome Crate's notice names both, still one notice. The walkthrough's last slide only if it fits as it is.
- It's free, so it opens in Belgium too, as the Welcome Crate does.

**First, the mockup:** the tab with the capsule locked, ready, and gone, phone and laptop, and the notice; to `stills/champion-capsule`; tell the director the sha.
Tests: granted once (two tabs, a race), not below level 5, opened once, a retry, an old account, a guest, a resident, an empty roll, the account's download and deletion.
PR body to notes/pr-body-champion-capsule.md. About 2 hours.
