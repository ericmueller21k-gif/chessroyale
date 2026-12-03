# Crate Keys for earned coins (Dec 3)

From the economy review (orphan branch review/fable-economy, review.md, "The one change I'd make first"): coins buy nothing and
crates pile up padlocked (a regular holds ~5,000 dead coins and 51 locked crates after a month). Lane: **full** (wallets): `full-e2e`
label, an independent review after. Effort xhigh (coins and wallets). Branch `claude/keys-for-coins`.

Do:
1. **The Shop's Crate Key card sells for real:** tap the price, a small confirm ("Buy a Crate Key for 100 coins?" Buy / Cancel, the
   existing pop-up's look), then the key lands in the locker and the coin count drops. Price `SHOP.prices.key` (100: Eric, Nov 18).
   Reuse `buyItem`/`applySpend` and the atomic-purchase rules (docs/decisions/2026-10-16-atomic-shop-purchase.md); one D1 batch, a
   ledger row, idempotent on retry, refused if short ("You need 100 coins. You have N.") with nothing moving on the page. Every other
   card keeps "Buying opens soon." Check what `SHOP_FREE` does: a key must cost its coins whatever it says; record the call.
2. **No beta ribbons:** `SHOP.discount` 0 (no "50% OFF", no struck prices). A struck price that was never charged is a deceptive
   former-price comparison (FTC, 16 CFR 233.1) once money is live; our legal call (CLAUDE.md, Nov 30). Keep the "Limited" clocks only if
   they're true; otherwise drop `SHOP.limited` to [] and record it.
3. **A new account's first daily crate comes with a key**, so the first reward opens (review, section 2).
4. Handbook and terms: the lines in docs/decisions/2026-12-03-keys-not-sold-yet.md change here ("A crate key costs 100 coins." and the
   terms' sentence); `handbook.test.ts` pins them. Update docs/areas/shop.md and payments.md (the spend path) in the PR.
5. A decision note `docs/decisions/2026-12-03-keys-for-coins.md` (short: the review's words, the calls).

Tests: unit tests for the spend (enough, short, retry, two taps at once), one focused e2e check in the existing shop spec (buy a key,
coins drop, key count rises; short refuses). Eric's guard tests: don't edit any (list any you touch in the PR body). One still per
platform (phone, computer) of the Shop with the live card. Read .claude/LESSONS.md and docs/rules/writing.md first.

Push work in progress at each real step; at the end write `notes/pr-body-keys-for-coins.md` on your branch (what changed, player-visible
changes, test checks changed old → new) and report in 5 lines. Don't open the PR. Commits end with only
`Claude-Session: <your session URL>`, no Co-Authored-By.
