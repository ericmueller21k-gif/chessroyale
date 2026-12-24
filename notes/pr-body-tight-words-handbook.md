# The Handbook says it once

The Handbook's own sections go from 4,534 words to 3,832 (privacy, terms and contact untouched). Eric, Dec 24: "just ask yourself, is this
redundant?" The odds, refund rules and the Weekly Cup's official rules stay as they were. The full before and after table, for Eric:
`notes/tight-words-handbook.md` on `claude/director-notes`. Stills: `stills/tight-words-handbook` (d936d285), key sizes included.

**Fixed:** Chess first said of 50 v 50 and Squads "Neither mode is ranked yet." Both have had ranks since Dec 5.

**New or changed words (old → new):**
- Bosses: "Pick a boss and a difficulty, then tap START. You play every move on a 10 + 10 clock." → "You fight a boss on a 10 + 10 clock."
- Quiet: "A boss uses none of its other powers on the turn it warns you…" → "A boss uses no other power from its ultimate's warning through the turn after it ends. On a Battle Tower floor, the other bosses wait too."
- The Stranger's four lines → two. The Battle Tower's shop: five paragraphs → six points. Chess Town's line moves up from under the shop.
- 50 v 50: "Not picking scores the same as your team's worst pick." "…extra 30-second periods for when their time runs out." "You can bring up to 7 friends, or play against bots."
- 1 v 1: "Your first 5 games place you. Each rank up to Radiant has 5 divisions."
- XP: "A game counts once you've made 15 moves of your own. Day 3 of each week of your streak adds a crate key, and day 7 adds a boss crate of your choice."
- Walkthrough (keys the other languages need): `tutorials.tour.handbookAbout` "Every rule and number, in one place. Open it any time from Settings." → "The rules, in one place. Open it any time from Settings."; `tutorials.tour.shopAbout` "Open crates for new pieces and items." → "Open crates for new items."
- Coins and prices: "Crate prices are in Crates and items."
- Fair play: "It stops invites and friend requests, and hides your lobby and party codes." "If your connection drops in a team match, you have 2 minutes to come back to your seat." (It read as if you could come back after resigning.)
- Everything else is a line or an ending cut.

**Checks changed** (`packages/app/test/handbook.test.ts`; none guards a rule in `docs/rules/eric.md`):
- "Neither mode is ranked yet" is said → "ranked yet" is never said.
- "Starting over makes the game longer, and everyone keeps their score." → "Everyone keeps their score."
- "your first 5 matches place you." → "Your first 5 matches place you."
- Crates cost "…coins, and each opens with a key. A Boss Crate…" → "…coins. A Boss Crate…"
- "Each of those games gives the rewards of up to 2 of these levels." → "A level you reach in one of these games gives its rewards in a later game that earns full coins".
- New: the streak's "A game counts once you've made 15 moves of your own."
- Prices: crate and bundle prices repeated → "Crate prices are in Crates and items." (each price is still checked there).

Lane: light (copy only).
