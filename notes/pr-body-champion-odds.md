**What changed.** Three things Eric asked for on Dec 28 (one PR, as both parts wait on the same branch).

- **Bramble's honey meter:** a second bar under his rage meter fills with honey yellow over the minute to his next bubble, and starts over as he dips his wand.
- **Every champion is equally likely** in the buy, the Welcome Champion Capsule and the Welcome Chest, however many of his colors you have. Before, one draw over every champion and color left made a champion you own in many colors come less often (8% to 19.5% for Eric). A new account's odds don't change.
- **The opening shows the odds window's own chance** from just before you got the champion. It showed a new account's.

**What players see.** The Champion odds window: equal champions, one decimal from 1% up (it had two), and the line "You never get the same champion and color twice, so the odds change as you collect." The opening's "% chance" follows the same numbers.

**Not changed.** The price, the colors' weights, what's on sale, how a buy is charged, and stored data.

**A page left open over the update** shows the old odds until it loads again (admins and testers only today).

**Review.** One independent review: the roll and the charging hold in every state. Its one finding, a capsule watched again after later buys showing other odds, is fixed with a test.

**Tests.** Locally: the champion, chest and Bramble specs, 60 passed on phone and computer. Unit: the meter's fill; the roll against the shown odds over 60,000 rolls from a real collection; the opening's chance with and without the new one in the list.

Checks changed, old → new:
- `champion-capsule.spec.ts`: new, the opening shows its chance.
- `champions.test.ts` "is the same as rolling again whenever you have it already": the champion drawn again with the color → the champion kept, his color drawn again. `[0, 0.5, 0.5]` exact → to 10 places.
- `buy-odds.test.ts` "the rarest champion and color leaves out the ones you own": the color's weight over all that's left → its share of its own champion's half.
- `champion-shop.spec.ts`, `champion-tab.spec.ts`: two decimals → the buy window's rounding. New: the opening's chance is the window's.
- `bramble.spec.ts` "lands as his pawn": the flight's first frame in your turn → your turn on within the flight's first quarter (its retry on main and in #1872: the screen can show it a frame early).
- `boss-bubble-header.spec.ts`: Bramble's meter added to its list.
- `handbook.test.ts`: "rolls again, so the odds move as you collect them" → the new line.

`docs/decisions/2026-12-28-champion-odds-equal.md`, `2026-12-28-bramble-honey-meter.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
