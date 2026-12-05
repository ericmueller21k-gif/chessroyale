# Purity looks: what each purity draws (Eric, Dec 5)

Lane: targeted (item art every crate item uses, plus a new overlay). The purity roll, its odds, what's stored and the crate
page's purity chips are unchanged.

## What changed

- **One mapping, in core:** `purityLook(blemish, blemishes = PURITY_LOOK.blemishes)` in `crates.ts` (plus `isSparkle`), with
  `PURITY_LOOK` in `settings.ts` (the `blemishes` switch, 80 / 25 / 20). `item-paint.tsx`'s `usePaint` and `Region` draw only
  from it, so every item, ride, the avatar, the 50 v 50 grid, the locker, the reveal, bot looks and the welcome crate follow it.
- 90%+ shines as before. **80–89.9% sparkles:** item-paint.tsx's `Sparkle`, two still glints (one path) drawn once over the item's
  frame after all its parts (a ride: the lower half of its frame, under the rider). They twinkle only in `.ia-live`, never with
  reduced motion. **25–79.9% is clean.** **0.1–24.9%:** blotches over `20 × (25 − purity) / 25`% of the item. **Exactly 0%:** one
  darker shade, as before.
- **Switch off** (`PURITY_LOOK.blemishes: false`): under 25% clean, exactly 0% seeded polka dots (`blotches.ts`'s `dotsPath`).
- **Town:** its pictures drop the sparkle along with the shine (`you-look.ts`), so an 80% item never looks finer than a 95% one there.
- **Bots** wear 55–79.9% (was 55–88): always drawn clean.
- **Words:** a worn item's details say "Sparkle" at 80–89.9% (`wornDetails`); the Handbook's crate line says what each purity
  looks like (`purityLookWords`, follows the switch); the internal handbook's purity line likewise (regenerated).
- Dev: `npm run preview:items -- out.png looks=1 items=…` draws every purity look (and 0% with the switch off).
- `ride-cells.ts`: re-measured (`scripts/measure-rides.ts`); only the drawing hashes changed, no cell moved.
- Docs: `docs/areas/shop.md`, `docs/decisions/2026-12-05-purity-looks.md`, the item-builder agent's preview line.

## Player-visible changes

The blemish no longer shows on any item at 25% or more; under 25% it's small (at most a fifth of the item). Items at 80–89.9%
get a sparkle. Mockup (top hat, Moon's Ride, scarf, Captain's Coat at 0%, 0% switch off, 1, 12, 24, 25, 60, 85, 95%):
`notes/assets/purity-looks/mockup.png` on `claude/director-notes`.

## Checks (old → new)

- New: `crates.test.ts` "purity looks": every band edge (0, 0.1, 1, 12, 24.9, 25, 79.9, 80, 89.9, 90, 100) under both switch
  settings; coverage grows and stays under 20%; agrees with `isShiny` / `isSparkle` and the default setting.
- New: `blotches.test.ts` polka dots: each dot wholly inside the item, the same for the same seed.
- `hunchess-rides.test.ts` `wornDetails`: adds "Sparkle" at 85% and nothing at 79.9%.
- `bot-looks.test.ts`: adds "every bot item is drawn clean".
- `town-rides.test.ts`: unchanged; its hashes were re-measured.
- No check removed or loosened. No e2e check added: nothing can force a sparkle purity on the crate reveal (`?shiny=1` forces
  90%+ only); the unit tests cover the mapping. No key-sizes sheet: no layout or box changed, only the art inside existing boxes.

Local: typecheck green; `vitest run packages/core packages/app` green (3,962 tests, after re-measuring the ride hashes).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu4LRQYPwVhhj9Nem9
