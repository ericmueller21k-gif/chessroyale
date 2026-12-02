# Speech bubbles above heads, in the space there is; Dash's time steal seen whole. Opus, high (characters, layout, animation). ~2 h

Eric, Dec 2, a computer screenshot (~2000 × 1100, a solo boss from the town, Dash): Dash's speech box ("Bro, I already know my move. No
cap.") sits over his face; the God King's ("Leave this one to me.") the same, "when we have space right above him ... we should be
measuring the space and using the space we have above these guys when they talk." And Dash's time steal: "When he pulls the timer in, it
disappears from the bottom ... it should go across the board and get yoinked into his clock so you can see that he's stealing your time.
And also ... the plus 10 seconds is like so small. We should make it the size of the actual ... seconds" (the "-0:30"/"+0:10" next to the
boss's clock in the top bar, and the player's clock at the bottom, "8:52").
Branch `claude/bubbles-and-steal` from main. Read CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`, `.claude/agents/characters.md`,
`docs/areas/bosses.md`, `docs/areas/god-king.md`, how a boss's line and the God King's line are placed (the boss sprite component, the
dock, `characters/*-lines.ts`), and Dash's steal (`characters/dash*`, effects).
1. **Bubbles:** every character line (each boss's, the God King's, sidekicks') goes **above the speaker's head** when there's room there,
   measured from the real layout (the speaker's box and the space up to the next thing above or the screen's top), with its tail pointing
   down at him; only when there's no room above, beside him on the side with more room, never over his face or the board's squares the
   player needs. On a phone and a computer, at the five viewports below. One shared placement function, not per boss.
2. **Dash's steal:** the time he steals visibly leaves the player's clock, travels across the board and lands in his clock at the top,
   at every viewport (it never leaves the screen); the "+N"/"−N" next to the clocks is drawn at the clocks' own digit size.
3. **Viewports** (Eric: "we should be able to just fit everything within 4 to 5 different known ratios"): use these five and say them in
   the PR: phone 390 × 844, phone landscape 844 × 390, tablet 1024 × 1366, laptop 1366 × 768, wide desktop 2048 × 1152 (≈ Eric's). Stills
   of each (a boss line, the God King's line, Dash's steal mid-flight) on `stills/bubbles-and-steal`.
Watch the animation frame by frame (`npm run frames:boss`). Tests: one check in the boss smoke or Dash's spec that a line's bubble doesn't
overlap its speaker's head box and stays on screen at two viewports; the steal's flight stays inside the window. Lane: boss lane (targeted
+ the boss kit). Push `notes/pr-body.md` (checks changed old → new); four-line report. Don't open a PR or wait on CI.
Commits end only with `Claude-Session: <your session URL>`. American English.
