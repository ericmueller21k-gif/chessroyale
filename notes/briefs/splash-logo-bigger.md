# The loading screen's HunChess logo: about half the screen's width. Opus, medium. About 40 min

Eric, Dec 2 (a screenshot of the splash on a ~2000 px desktop: a small "HunChess™" in the middle of an empty screen): "Can we also make
this a lot bigger? ... the loading right before the main menu. So for desktop and browser ... this should just be about half the width of
the screen." The logo is the shell's (`packages/app/index.html`, `#shell .fd-splash .fd-logo`, drawn before the app's CSS) and the app's own
splash (`.fd-splash .fd-logo { font-size: 34px }` in `packages/app/src/styles.css`); the loading bar sits under it
(`.hc-load { top: calc(50% + 36px) }`). Both must match exactly (the shell hands over to the app's splash without a jump).
Do: size the logo by the window so it spans about half the width on a computer (e.g. a font size from `vw`, capped by the height so a
short window still fits it, never below today's 34 px on a phone), and move the loading bar to sit the same gap under it at every size.
Phones: about half their width too is fine (it stays readable; check the small phone). Read CLAUDE.md, `.claude/LESSONS.md`,
`docs/rules/eric.md`. One focused check in an existing spec (the logo's width ≈ half the window at 1920 × 1080 and the bar under it,
no overlap; the shell's and the app's splash the same box). Stills: phone and 1920 × 1080 (one each) on `stills/splash-logo`. Lane: light.
Branch `claude/splash-logo` from origin/main. Push; `notes/pr-body.md` (player-visible; checks old → new); two-line report. Don't open a PR.
Commits end only with `Claude-Session: <your session URL>`. American English.
