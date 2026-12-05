# Purity looks: what each purity draws (Eric, Dec 5)

Opus, effort high (item art every crate item uses; a new overlay). Lane: item-builder. Targeted lane (the purity ROLL, its odds and
what's stored don't change: only what a purity draws, plus the words that describe it). Branch claude/purity-looks from main.

Eric, Dec 5 (his final words win over his first ones in the same message): "the blemishing just looks really bad." The purity number,
its odds and the crate page's purity chips stay exactly as they are. What each purity DRAWS changes:

| Purity (as shown) | Draws |
|---|---|
| 90 - 100% | the shine, as today (`isShiny`). Unchanged. |
| 80 - 89.9% | NEW: a small sparkle (a glint or two) over the item. One overlay drawn the same way over every item, like the shine, so no item needs its own art. Clearly less special than the shine. |
| 25 - 79.9% | clean: no blemish, no effect. (55% and 79% look the same.) |
| 0.1 - 24.9% | a blemish (today's blotches) over a share of the item that grows as purity falls: none at 25%, 20% of the item at 0.1-1%. Coverage = 20 x (25 - purity) / 25, capped at 20. |
| exactly 0% | the whole item one darker shade of its color (today's 0% look; a desirable rarity). |

**A switch** in settings.ts (one setting, e.g. `PURITY_LOOK.blemishes: true`): Eric may later say "no blemishes". With it off:
0.1 - 24.9% draws clean (no blemish at all), and exactly 0% draws a scattered polka-dot pattern of small round blotches over the item
(random by the item's seed) instead of the dark shade. Everything else the same. Unit-test both settings.

Do:
- The mapping in ONE place (core: purity -> look), used by item-paint.tsx / blotches.ts / Items.tsx / rides and anything else that
  draws a finish (grep `blemish`, `isShiny`). The town, bot looks and the welcome crate use the same path.
- Words: item details show "Sparkle" for 80-89.9% the way "Shiny" shows for 90%+ (wornDetails in item-details.ts); the Handbook's and
  internal handbook's purity lines say what each purity looks like now (docs/rules/writing.md; `npm run handbook:internal`).
  The 0% name stays whatever it is today.
- Mockup FIRST, then keep building: a sheet of 4 items (a hat, a ride, a scarf-like thin item, a big body item) at 0%, 0% with the
  switch off (polka dots), 1%, 12%, 24%, 25%, 60%, 85%, 95% -> notes/assets/purity-looks/mockup.png on claude/director-notes, and
  report it to the director at once. Don't stop: carry on building with that look unless the director says otherwise.
- Every place an item is drawn small (the pawn in a 50 v 50 grid, the town) must stay cheap: the sparkle is one tiny overlay, no
  per-frame animation unless the shine already animates there (then match it).
- Guard: unit tests for the mapping (each band edge: 0, 0.1, 1, 24.9, 25, 79.9, 80, 89.9, 90, 100) under both switch settings.
  One focused e2e check in the existing items/crate spec if the sparkle shows on the crate reveal.
- Update docs/areas/shop.md and a short decision note. PR body to notes/pr-body-purity-looks.md (changed checks old -> new).
  Push and report; don't open the PR.
