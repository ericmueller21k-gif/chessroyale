## A tablet held sideways shows the laptop's layout, scaled to fit

Eric, Dec 7, at the 1024 × 768 cell: "look at how small the bosses are. That's just no good." The director's call: the laptop's layout,
scaled to fit. Decision: `docs/decisions/2026-12-08-tablet-across-laptop.md`; the rule: `docs/areas/hub.md`, "A tablet on its side".

**What changed**
- `packages/app/src/tablet-across.ts` (new, imported first by `main.tsx`): the one place that decides it. A touch screen with no hover,
  on its side, a tablet (short side at least `BOSS_CHECK.tabletSide`) narrower than `TABLET_ACROSS.width` (1366, new in settings.ts)
  gets the viewport meta `width=1366`; upright again, `width=device-width`. It follows turning and a pointer change.
- `packages/app/src/media.ts`: a query that needs a computer's width and a mouse (the side menu, the game frame, the boss's sides) also
  holds on a touch screen on its side at least 1366 wide. Without this, the 1366-wide tablet still got the phone's top bar.
- The town's two hints ("Tap where you want to go.", "Tap here to type") stay "Tap" on a touch screen in the computer's frame.
- `e2e/areas.json`: `tablet-across.ts` is a shared foundation, like `media.ts` (both run the whole suite).

**Player-visible:** a sideways tablet (1024 × 768, 1180 × 820, an iPad mini; a 12.9-inch iPad at 1366 too) gets the laptop's screens,
side menu and all, scaled down to fit, laid out at 1366 × 1024 or 1366 × 949, so a little taller than a laptop's. Phones (sideways
too), upright tablets and computers don't change.

**Stills** (`notes/assets/tablet-across/`, README there): home, the town, a solo boss battle, a three-boss tower floor and the shop, each
at 1024 × 768 and 1180 × 820 (touch) beside the laptop; and the key-sizes sheet of home, whose "tablet across" cell now shows the laptop's
layout from the sheet's own touch emulation (no change to `scripts/key-sizes.mjs`). No 1180 × 820 cell in `KEY_SIZES`: eric.md lists
the sizes, so that waits for the director.

**Tests:** app `tablet-across.test.ts` (new: who gets the width; index.html's viewport is the one it goes back to); `media.test.ts`
(the mouse rule). e2e `home-layout.spec.ts`, "a tablet held sideways": 1366 wide with the side menu, then turned upright, 768 wide with
PLAY. Local: typecheck; app unit suite (245 files, 3499 tests) green; the new e2e and "a phone held sideways" green on desktop.

**Checks changed (old → new):** `media.test.ts` "leaves alone what already asks for a mouse": a computer's width with a mouse is no
longer left alone (new test for it); the plain `(hover: hover) and (pointer: fine)` is. No guard test of Eric's rules changed.

Lane: targeted (media.ts is a shared foundation, so the PR's e2e runs everything). Effort high.
