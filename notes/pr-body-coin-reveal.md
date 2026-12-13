# Coin reveal after a purchase; best-value pack +30% (6,550 coins)

## What changed for players
- **Coin reveal pop-up** (Eric, Dec 13). Back from Stripe with coins credited (`/shop?paid=<session>`), a pop-up in the end screen's
  blue window opens over the coin pop-up: "COINS ADDED", coins drop onto the pack's pile and its count runs up, then a smaller bonus
  pile stacks up beside it ("+1,526", "+30% BONUS"), and the total under them counts up to what was credited ("6,550"). It uses the
  end screen's coin sounds (`clawCoin` as coins land, `sell` at the end), which respect the sound setting. OK, a tap outside or
  Escape closes it, and a tap inside skips to the end. The box keeps one size from its first frame to its last. It plays once per
  checkout on a device, so a reload of `/shop?paid=` shows only "N coins added." The first purchase's pop-up comes after it.
  The 200 pack (no chip) shows one pile.
- The split uses the cards' own math (`revealSplit`): the base is the pack's price at the 200 pack's rate, so the bonus matches the
  "+N%" chip. Piles are drawn capped (`PAYMENTS.reveal`: 1 coin per 200, at most 21 a pile) on one canvas, reusing CoinStrip's drawing.
- **The $49.99 pack: 6,000 → 6,550 coins** (its chip now reads +30%; 6,500 would read +29%; "or about 187 games of play"). Its id
  stays `coins-6000`, because stored purchases keep their own pack id, coins and cents.
- The test servers' stand-in checkout is unchanged (plain line, no reveal).

## Changed checks (old → new)
- `e2e/profile.spec.ts` "buying coins through Stripe": after `/shop?paid=cs_test_e2e`, the first purchase's pop-up came at once →
  the reveal first (one pile, total 200, no bonus), OK, then the first purchase's pop-up. **Added:** the 6,550 pack's chip reads
  +30%; its reveal shows 5,024 + 1,526 = 6,550 and "+30% BONUS", keeps its size from start to finish, closes on Escape, and a reload
  of the same address doesn't play it again.
- `packages/app/test/coin-screen.test.ts`: chips `[null, 4, 10, 14, 19]` → `[…, 30]`; games of play `171` → `187`; new `revealSplit` test.
- `packages/core/test/payments.test.ts`: the packs `[4999, 6000]` → `[4999, 6550]`.
- `packages/server/test/refunds.test.ts`: a chargeback test buys the pack by its coins, `6000` → `6550`.
- No guard test of `docs/rules/eric.md` changed.

## Tests
Typecheck; unit tests for core, app and server all green locally (6,831); the two "buying coins" e2e tests on the phone project
pass locally. Key-size sheets (mid-pile and finished) and a phone GIF are on branch `stills/coin-reveal`.

Lane: targeted (a new pop-up and a pack's coins in settings; no server or stored-data change). Decision note:
`docs/decisions/2026-12-13-coin-reveal-and-best-value.md`; `docs/areas/payments.md` updated.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs17926GbfnLmvNnBb
