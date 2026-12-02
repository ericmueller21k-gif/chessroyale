# The loading screen's HunChess logo: about half the window's width

Eric, Dec 2: "Can we also make this a lot bigger? ... the loading right before the main menu ... this should just be about half the width of the screen."

## What changed
- One size for the splash's logo, `--splash-logo: max(34px, min(8.5vw, 18vh))` in `packages/app/index.html`, used by the shell's splash and the app's
  own splash (`styles.css`), so the shell hands over without a jump.
- The loading bar moves with the logo and stays 17 px under it at every size.
- Decision: `docs/decisions/2026-12-02-splash-logo-half-width.md`; `docs/areas/hub.md` updated.

## What players see
- On a computer the logo on the loading screen spans about half the window (957 px of 1920 at 1920 × 1080), with the bar just under it.
- On a phone nothing changes: the logo stays at 34 px, which is already about half the width (196 px of 390; 196 of 320 on a small phone).
- Stills: branch `stills/splash-logo` (`splash-logo/phone.png`, `splash-logo/desktop-1920.png`).

## Checks (old → new)
- Added to `e2e/home-layout.spec.ts`: "the splash's logo (Eric, Dec 2)": at 1920 × 1080 the logo is 45 to 55% of the width, the bar 8 to 30 px under it,
  and the app's splash logo the same box as the shell's (within 1 px). None changed or removed.
- Local: that test and the two shell/loading-bar tests next to it pass on phone and desktop; typecheck passes.
- Lane: light (CSS size and position). `index.html` is a shared foundation, so CI's e2e runs the whole suite.
