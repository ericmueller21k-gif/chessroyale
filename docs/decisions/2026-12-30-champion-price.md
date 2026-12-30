# A random champion costs 250 coins

Eric, Dec 30: "drop champion prices to 200", then "250, just 250, easier." It was 500 since Dec 22.

- **The setting:** `SHOP.champions.price` in `packages/core/src/settings.ts`, 500 → 250. The shop, the Champions tab, the preview, the Handbook and the
  server all read it. The other prices stay (Eric, the same message: "I think it's fine for now").
- **A page opened before the change** still says 500. The server refuses that price, charges nothing and gives the new one, as with any price that
  moves (`docs/decisions/2026-12-22-price-shown.md`).
- **My call:** champions bought at 500 are only testers', so nothing is paid back.
