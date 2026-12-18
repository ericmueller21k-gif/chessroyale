# Purity looks (Dec 5, 2026)

Eric, Dec 5: "the blemishing just looks really bad." The purity roll, its odds and the crate page's chips are unchanged; only
what a purity draws changed, in one place (core's `purityLook`, `PURITY_LOOK` in settings.ts):

| Purity | Draws |
|---|---|
| 90–100% | the shine, as before |
| 80–89.9% | a sparkle: two still glints (a big and a small four-pointed star) over the item |
| 25–79.9% | clean |
| 0.1–24.9% | blotches over 20 × (25 − purity) / 25 % of the item |
| exactly 0% | one darker shade all over, as before |

`PURITY_LOOK.blemishes: false` (for a later "no blemishes"): 0.1–24.9% draws clean and exactly 0% draws seeded polka dots.

Calls made:
- **The sparkle is the item's, not a part's.** It's drawn once after all of an item's parts, over its frame (a big glint upper
  left, a small one lower right, nudged by the seed), so no later part covers it. A first try put it on the first painted part,
  and on Moon's Ride the star's seat (drawn first) hid it. A ride's frame holds its rider, so a ride keeps the glints in its lower half.
- **Still, except where the item is the focus.** The glints twinkle only in `.ia-live` (the reveal, the locker preview, a profile),
  as the items' own animations do, and never with reduced motion. In a 50 v 50 grid it's one extra path per sparkling item.
- **The town draws neither the shine nor the sparkle.** The town already drops the shine from its pictures; drawing the sparkle
  there would make an 80% item look finer than a 95% one.
- **Bots wear 55–79.9% (was 55–88)**, so a bot's look is always drawn clean and never passes for a lucky roll.
- **No e2e check.** Nothing can force a sparkle purity on the crate reveal (`?shiny=1` forces 90%+ only), and adding a test switch
  for it is more than the check is worth; the unit tests cover every band edge under both settings.
- The 0% look keeps its name (no name is shown for it today).
