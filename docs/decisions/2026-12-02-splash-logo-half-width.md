# The splash's logo: about half the window's width (Dec 2, 2026)

Eric, Dec 2: "Can we also make this a lot bigger? ... the loading right before the main menu ... this should just be about half the width of the screen."
The logo's size is one variable, `--splash-logo: max(34px, min(8.5vw, 18vh))` in `packages/app/index.html`, used by the shell's splash and the app's
(`styles.css`), so the handover never jumps. The wordmark is about 5.85 em wide, so 8.5vw spans about half the window (957 px at 1920 × 1080). The 18vh cap keeps
it inside a short window, and 34 px (the old size) is the floor, so phones keep today's logo, which is already about half their width. The loading bar moves
with the logo and stays 17 px under it, as before. The bar itself keeps its size (240 px wide): the brief asked only to move it.
