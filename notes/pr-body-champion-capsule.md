# Welcome Champion Capsule: one free random champion per account

Eric, Dec 21: a free random champion, never tradeable, beside the first Welcome Crate. **It goes live with this merge:** every signed-in account gets one
on its next visit, though the Shop sells no champions yet. To hold it back, empty `WELCOME_GIFT.championCapsule`.

- **What it draws from:** its own list, `WELCOME_GIFT.championCapsule` (Storm Wizard, Ninja, Reina, Goose, Bunny, Baboon), with the shop's roll.
- **One per account:** table `champion_capsules`, one ledger op to give it and one to open it (`POST /api/shop/capsule`). A retry, a lost answer or a second
  tab gets the same champion, and never one the account has. Accounts from before get one too. Guests, bots and residents never do.
- **Free:** it costs and pays nothing. The champion is `no_trade`. It opens in Belgium, and rests while the shop does.
- **Deletion and "your data"** include it. An overloaded database answers "busy", never a profile without it.

**Player-visible changes**
- A card at the top of the Champions tab: your level below level 5, then "Open". Its window has "Show odds" and says the champion can never be traded.
- The shop's own opening with Use and Done, plus "Not tradeable". Left early, the card stays and replays the same champion.
- The first Welcome Crate's notice names both gifts. The Handbook has the capsule and its odds; the privacy page and terms name champions.
- **Shop windows:** one taller than its room scrolls to Close (360 x 640 with both bars up). On a computer the page no longer hides the maintenance
  banner's words behind an open window. Escape closes only the top one of two windows.

**Checks changed (old → new).** None guards a rule in `eric.md`.
- `arrival.test.ts`: `/api/me` at most 24 and 16 statements → 29 and 17 (five to give it, once; one to read it); 17/3 → 18/3, still 3 trips. Its golden
  answers gain `capsule`. A refused first load also gives one capsule.
- `solo-abandon.test.ts`: the ledger holds the crate's op → the crate's and the capsule's. `admin-copies.test.ts`: both accounts start with theirs.
- `welcome-crate.spec.ts`: the first notice's words → the ones naming both gifts.
- `ledger.test.ts`: `champion_capsules` joins the balance tables; an exception now names its column. `account-data.test.ts`: its columns.
- `champions.test.ts` (app): the capsule's list is checked as the Shop's roll is. `handbook.test.ts`: the capsule's lines and odds.
- New: `champion-capsule.test.ts` (16) and `e2e/champion-capsule.spec.ts` (3, one at every key size with 0, 48 and 96 px of bars).

**Run locally:** typecheck; every unit test; the capsule, opening, tab, shop, crate, quests and Handbook specs; the champion `@perf` specs. Every key size,
light and dark: `stills/champion-capsule`. Full lane: `full-e2e`, an independent review and the layout watch.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrpXu9XCDQUn3tNfoD
