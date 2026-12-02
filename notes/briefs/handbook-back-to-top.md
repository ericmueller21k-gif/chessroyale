# Handbook: a "Back to top" button on phones (Opus, medium; light/targeted lane, UI)

**Eric, Dec 2:** "The handbook on mobile is quite long and that's fine, let's add a nice touch, if you don't tap for a second, fade in a
'back to top' small button bottom centered, saves scrolling and there's also no back button".

Read `CLAUDE.md` (phone-first, light and dark mode, "nothing hidden, nothing shifts": this button is Eric's named exception: it fades in
over the page, nothing moves), `docs/rules/writing.md`, `.claude/LESSONS.md`, the Handbook screen `packages/app/src/screens/Handbook.tsx`
and its styles, and `e2e/handbook.spec.ts`. Branch `claude/handbook-back-to-top` from origin/main.

**Build:** on phone widths (the app's phone breakpoint), once the reader has scrolled down past about one screen and then hasn't touched
or scrolled for 1 second, a small pill button fades in at the bottom center: an up arrow and "Back to top". It floats over the page
(fixed, above the bottom safe area), never pushes anything, 44 px tall to tap, in the app's light and dark colors. Tapping it scrolls
smoothly to the top. It fades out while the reader is scrolling or touching, and stays hidden near the top. One small timer, no new
dependencies (simple beats flashy). Also check whether the Handbook on a phone has a way back (Eric: "there's also no back button"); if
it has none at the top, say so in your report with a one-line proposal, but don't build it.

Prove it: one focused check added to `e2e/handbook.spec.ts` on phone (hidden at top; appears after a scroll and 1 s idle; tap → top;
hidden while scrolling), typecheck. One still for Eric (phone, the button showing, light and dark side by side) sent to me as a file
path, not committed under `docs/`. Decision note about five lines. Push; PR body to `notes/pr-body.md` (short). Don't open PRs or wait on
CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 4 lines.
