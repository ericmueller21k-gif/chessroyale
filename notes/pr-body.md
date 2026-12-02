## The crate page, redesigned as a crate room

Eric liked mockup v2 (Dec 2). This builds it in the app for every crate kind.

**What players see**
- Every crate page is a dark room in the crate's own color (series blue, Mythic purple, each boss crate its own tint, the Welcome Crate gold), the same in light mode. The crate's art is larger, on a stage with a spotlight, rays, a glow and three twinkling sparkles (CSS only).
- The name, then a gold "▶ Open · 1 key" ("▶ Open" for a boss crate). When it can't open it's greyed, with the reason under its label. The description line and "You have N" are gone; the bonus count moved to the crate's row in the Crates tab ("You have 2 (1 bonus)").
- **What's inside:** a row per tier (supply boxes or presents, then the Transcendent spin with its rainbow gem), each with its chance and item count. A tap opens its items as tiles (art and name, by tier then name; a spin's tiles say their own chance); a tile's tap opens the preview; a second tap closes the row.
- Under the tiers, two closed rows: "Bonus crates · 25%" (opening to the same odds words as before) and "Colors and purity". Neither choice is stored. Every section is closed again whenever you leave the page.
- Closed, it fits 390 × 844 without scrolling, and 360 × 740 too (a smaller stage under 760 px of height).

**Lane:** targeted (a redesigned screen with logic). Frame rate measured once (the sparkles twinkle): 4 s on the crate page at 4× CPU slowdown, 240 frames, max 16.8 ms, none over 20 ms.

**Specs run locally (all pass, 34 tests):** `crate-banner`, `welcome-crate`, `xp-rewards`, `test-switches`, and the crate tests in `shop.spec.ts`.

**Changed checks (old → new):** none guards a rule in `docs/rules/eric.md`.
- `shop.spec.ts` "a crate page (Nov 27) … Colors and purity opens by default and stays closed once closed" → "a crate page (Dec 2): closed on arrival and fits a 390 × 844 phone; a tier opens to its tiles and a tile previews; all closed again after leaving (back, another tab, a reload); a tap on the crate asks first". The Open-under-the-crate width check is gone (the stage is now wider than the button); the purity chips check, the confirm and the opening's pull-back checks stay.
- `shop.spec.ts` Mythic Crate: `.odds-row` Transcendent 100% and Banana Suit 2.0%, and the "Every one opens…" sentence → the one `.tier-row` at 100% and the Banana Suit tile's 2.0%. `.crate-held` "You have 5" / "None can be earned yet" → `.crate-open-why` "None can be earned yet".
- `shop.spec.ts` boss crate: `.crate-held` "You have 2." → Open enabled; "You have none. Babur's shop…" → the same words in `.crate-open-why`.
- `shop.spec.ts` rare frames: `.odds-item .odds-art.frame-gold/diamond` → `.crate-tile.frame-gold/diamond` after opening the Transcendent row.
- `crate-banner.spec.ts`: `.crate-hero strong` → `.crate-title`; 4 box rows + every item row → 5 `.tier-row`s naming the crate's box; "You have 1, and 1 key." → Open enabled; "You have 1 (1 bonus), and 1 key." on the page → "You have 1 (1 bonus)" on the row.
- `xp-rewards.spec.ts`: "You have 2, and 1 key." dropped; "You have 1. You need a crate key…" → `.crate-open-why` "You need a crate key…".
- Open's name `/Open · uses 1 key/` → `/Open · 1 key/` (crate-banner, test-switches, xp-rewards, shop).

Decision: `docs/decisions/2026-12-02-crate-page-v2.md`. Stills: branch `stills/crate-page-v2`.
