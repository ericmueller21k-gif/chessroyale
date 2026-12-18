# Each boss's own crate everywhere, and "Open this crate?" in the crate room's look

Eric, Dec 6 (iPhone screenshots of Smudgy's Boss Crate): "why is it showing beta crate where it should be showing boss crates" and,
on the pop-up, "It looks nothing like our game pattern." Decision: `docs/decisions/2026-12-06-boss-crate-looks.md`.

## What changed

- **Boss crates use their boss's own drawn crate.** Each boss's shop room already draws its crate on the counter (`SHOP_<BOSS>_PIECES.crate`).
  Its first idle frame (the same frame the shop's card shows) is baked to a small picture, `packages/app/src/town/shops/boss-crates/<boss>.png`
  (0.2 to 0.5 KB each, 14 bosses), by the new `scripts/bake-boss-crates.ts`. `BossCrateArt` in Crates.tsx draws it, crisp (`image-rendering:
  pixelated`), in:
  - the Crates tab's boss crate rows,
  - the level's boss crate choice (its row in the Crates tab and each crate on its page),
  - a boss crate's page stage (`RoomStage`),
  - a bonus boss crate's card in an opening (`BonusCard`),
  - the shop's card when a room has no frames of its own (it always has them today, so the card is unchanged).
- The pictures are baked so the Crates tab never loads a room's art chunk. Measured in a production build, those chunks are 11 to 36 KB
  (5 to 16 KB gzipped) each, about 150 KB gzipped for all 14, and loading one builds every piece of that room.
- The crate has no token on its corner any more. At the row's 64 px the token covered about a fifth of the drawing, and the boss's name
  is always beside it. A boss with no drawn crate would keep the Beta look and his token.
- **"Open this crate?"** keeps MatchMenu's `Confirm` at the same size and place, restyled only under `.crate-confirm-overlay`. It gets a
  dark glow in the crate's room color, the page's pixel heading font, the room's text colors, a Cancel like the stage's "‹ Crates" button
  and the page's gold Open. It looks the same in light and dark mode, as the room does. Every other `Confirm` is unchanged.
- Left as they are: the shop page's generic "Boss Crate" card (a random boss's crimson chest with the "?" seal, `BossCrateArt` in
  Items.tsx), and the opening strip's supply boxes, which are the tiers' boxes and were never the crate's picture.

## What players see

- In the Crates tab, on a boss crate's page and in the boss crate choice, each boss crate shows that boss's own crate (Smudgy's paint
  chest, Boingo's striped box, Ginger's present, and so on) where all of them used to show the Beta crate with a token.
- The "Open this crate?" pop-up looks like part of the crate room: dark, in the crate's color, with the pixel font and a gold Open.

## Stills (every key size, `docs/boss-crate-looks/`)

| | Before | After |
| --- | --- | --- |
| Crates tab, boss crates | `before-crates-tab.png` | `after-crates-tab.png` |
| Smudgy's crate page | `before-smudgy-page.png` | `after-smudgy-page.png` |
| "Open this crate?" | `before-open-pop-up.png` | `after-open-pop-up.png` |
| "Open this crate?", dark mode (phone, laptop) | | `after-open-pop-up-dark.png` |

## Checks

- Added: `packages/app/test/shop-room.test.ts`, "each boss's own crate, baked for the Crates tab": every boss crate has a picture, and
  each one matches its room's crate pixel for pixel. If a room's crate changes, run `npx tsx scripts/bake-boss-crates.ts` again.
- Changed: `packages/app/test/bonus-crate.test.ts`. Old: "a boss crate: its boss's token on the crate, no key …" (it found a
  `TokenArt` for tiger). New: "a boss crate: its boss's own drawn crate (Dec 6, no token), no key …" (it finds the drawn crate for
  tiger and checks there's no `TokenArt`). The other checks in it are unchanged. Not a guard test.
- Removed: none. No guard test from `docs/rules/eric.md` is touched.
- Run locally: `npm run typecheck`; `npx vitest run` on `shop-room`, `bonus-crate` and `crate-open` (all pass); e2e `shop`, `xp-rewards`, `claw` and
  `welcome-crate`, phone and computer (55 passed, 14.3 minutes). CI's fast check picks 45 specs for these paths, because `styles.css` is
  shared and the PNGs sit under `town/shops`.

Lane: light (markup and CSS, plus baked data that a unit test checks). The director decides.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
