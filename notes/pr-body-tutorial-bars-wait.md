# The tutorials' end pages fill their bars where you're looking

Eric, Jan 1, on the 1 v 1 tutorial's end: "the XP bar happens, but it's grayed out in the background … You don't even realize you're getting XP added because it's hidden."

**What players see**
- 1 v 1 tutorial: under "Checkmate! You won." the rank row stands still at 45 / 80 and the number at +0. When he says a win earns rank points, the light arrives, the number counts to +21 and the bar fills to 66, with the usual sounds.
- 50 v 50 tutorial, the same cause: its XP filled in the dark behind the podium. At the XP step the bar now starts to fill about half a second after the light arrives, with "+50 XP" beside it. The count at the top of the page is skipped there, as it's out of the light.
- Tapped on early, or left and come back to: the end values at once, never a half-filled bar or a second fill. Skipping the tutorial stops the count too.
- Real games' end pages: no change. No text changed.

**How**
- `EndScreen.tsx` reads a cue from a context (`EndCued`: wait, play, fill, end). Only the two tutorials set it; with none it plays at once, as before.
- Holding the result back (the "still coming" state) didn't fit: the page then shows the player's own real rank instead of the borrowed Gold III, and "Updating your rank…".

**The other tutorials:** Battle Tower's tickets already land in the light. Squads and Boss Battle show no rewards at their end. Nothing to fix.

**Checks**
- New: `tutorial-duel.spec.ts`, the rank bar stands still under "Checkmate! You won.", fills on the next step, and is at its end on a return.
- New: `tutorial-crowd.spec.ts`, the XP stands at 0 behind the podium and reaches 50 at its step, moving within 1.5 s of the line (0.5 s measured; a count first took about 3).
- Changed (old → new): `tutorial-duel.test.ts`, the stand-in context gains `ahead: () => false`; what it checks is the same. None removed.
- Local results: all 10,498 app, server and core unit tests and the typecheck pass; both tutorial specs pass on phone and desktop.

**Lane:** targeted. `EndScreen.tsx` is a shared foundation, so CI runs every spec.
**Stills:** branch `stills/tutorial-bars-wait` (phone frames, and a sheet of all eight key sizes for each tutorial).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs4DfTaxvaV98xhfij
