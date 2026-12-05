# Tower shop, step 1: Tickets, the seal's shop card, the result-screen ticket stack, the rotating 3

Model Opus, effort **xhigh** (stored data and a wallet: D1, earning, spending). **Full lane**: add the `full-e2e` label note in your
PR body; the director runs an independent review. Branch `claude/tower-shop-tickets` from `main`. One PR: the director opens it from the PR title and body at the end of your report.

## Read first
- `CLAUDE.md`, `docs/rules/writing.md`, `docs/rules/eric.md`, `.claude/LESSONS.md`.
- `docs/areas/battle-tower.md` (the tower, its lobby, "The seal's shop"), the accounts/shop area pages for how wallets are stored.
- The design, with Eric's words: `notes/briefs/tower-shop-design.md` on branch `claude/director-notes` (`git fetch origin
  claude/director-notes && git show origin/claude/director-notes:notes/briefs/tower-shop-design.md`). Eric OK'd it and the seal's look
  on Dec 5.
- How the seal's card works now (#1271): `ShopRoom.tsx` card "aside", `shops.ts` `ShopDef.aside`, `docs/decisions/2026-12-05-tower-shopkeeper.md`.

## Build (this PR only; items' effects are steps 2 to 4)
1. **Tickets**, a tower-only currency on the account, kept across climbs. Stored in D1 with a migration, written only by the server,
   the same way the existing wallets (coins, boss tokens) are written: one place, idempotent per floor result (a retried result never
   pays twice). Earned per floor WON, more on higher floors, 0 on a loss; every number in `packages/core/src/settings.ts`. A party
   member earns their own. Guests: follow what other wallets do for guests.
2. **The result screen** after a won tower floor: the tickets shoot out in a few directions, land and settle into one stack with its
   count (Eric: "they just kind of shoot out in different directions and then... land... a single stack"). Keep it small and cheap: reuse
   an existing particle or hop animation before writing a new one (CLAUDE.md, "Simple beats flashy"). Draw the ticket in code (Eric:
   "we can draw our own tickets"), a small arcade ticket.
3. **The seal's card** gets a real shop: your ticket count, and **3 items** from the pool (the five in the design: Extra Pawn,
   Reinforcement Bishop, Comeback Knight, Extra Life, Slow Start; plus Cleanse, the God King item), with prices from settings. The 3
   re-roll each time the player clears a floor (seeded on the server so it can't be re-rolled by reloading). An item whose effect isn't
   built yet shows greyed with "Coming soon" and can't be bought (nothing hidden: Eric's rule). An item locked by floor shows greyed
   "Unlocks after floor N" (N from settings). Keep his Talk.
   - So in this PR nothing is buyable yet. Still build the buy path on the server (spend tickets, add the item to the player's tower
     items, one carried into a floor) and unit-test it, so step 2 only switches items on.
4. Where the count shows: the seal's card and the result screen in this PR. The lobby and the match's top bar wait for Eric.

## Mockup first
Before wiring the UI, push stills of the shop card (phone and computer) and a strip of the ticket stack's frames to
`claude/director-notes` under `notes/assets/tower-shop-1/` and tell the director in one line; keep building while Eric looks.

## Tests (helper testing budget, full lane)
Typecheck; unit tests of the packages you touch (the wallet's idempotence and the re-roll's seed especially); the battle tower e2e
spec, plus one focused check for the card and one for the result-screen stack, added to existing specs. Every key size for the card and
the result screen (`node scripts/key-sizes.mjs`). Add any new paths to `e2e/areas.json`.

## Docs
A decision note `docs/decisions/2026-12-05-tower-tickets.md` (Eric's words, the calls you made). Update `docs/areas/battle-tower.md`.

## Report
Push work in progress at each real step. Finish with: the branch and head, the PR title and body (what changed for players, the code,
checks changed old → new, tests run), and the stills' paths. Don't open the PR or wait on CI.
