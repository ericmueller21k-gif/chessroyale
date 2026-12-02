# The God King's move no longer moves the page on a computer

**Lane: targeted** (a screen's class: the battle's shared frame on one more screen; no new logic). Specs this PR runs
(`e2e/areas.json`): `e2e/formats.spec.ts` (the new check) and Crowd's specs (`screens/Crowd.tsx`), plus the smoke set.

## What changed
- Eric, Dec 2 (a computer about 2000 px wide, a solo boss): when the God King plays a move, the side menu, the board and his
  dock moved, his cape went off screen and the move list shrank.
- **The cause wasn't the tilted banner.** It's clipped inside its own layer over the board and never widened the page
  (sampled every frame: no scroll on a phone or a computer). His move plays in the crowd's reveal (`CrowdReveal`), which never
  took the battle's shared frame (`bf-frame`, Nov 26). On a computer its columns had other sizes (at 1920 px: the board's area
  1005 px in place of 952, the side column 280 in place of 332 at 2000 px), so the side menu's frame re-centered (12 → 24 px)
  and the board moved. His Last Stand plays there too and moved the same way.
- **The fix:** `CrowdReveal` and `WatchScreen` add `bf-frame` when `bossFramed(match)`, like Play, Boss, Reveal and Recluse2.
  A phone is unchanged (those rules are computer-only).

## Player-visible changes
- On a computer, nothing moves when the God King plays a move or makes his Last Stand. The page stays exactly as it was on your move.

## Checks
- New: `e2e/formats.spec.ts`, "the God King plays a move on a computer: the side menu, the board and the dock keep their boxes
  through his cut-in, no page scrollbar (Eric, Dec 2)" (desktop project, 1920 × 1080). It fails on main (429 frames moved) and passes
  with the fix.
- Changed or removed: none.
- Local: typecheck; the app's unit tests (3303 passed); the new check; `frames:boss` (a plain move, phone and 1920); the God King's
  move frame by frame at 1920, and his Last Stand's boxes at 1920 (before: menu 12 → 24 for its whole length; after: held).
- Still: `stills/gk-banner-no-shift` (`desktop-1920-mid-banner.png`).

Docs: `docs/decisions/2026-12-02-gk-banner-no-shift.md`; `docs/areas/bosses.md` (the shared frame's screens); the lesson in
`.claude/LESSONS.md` and `docs/history/lessons.md`.
