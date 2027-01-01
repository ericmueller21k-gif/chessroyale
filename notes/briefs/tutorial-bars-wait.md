# The tutorial's bars fill where you're looking (Eric, Jan 1, 02:33Z)

Read `notes/briefs/rules-common.md` first, then `docs/areas/` for the tutorials, `docs/rules/eric.md`, `docs/rules/writing.md` and `.claude/LESSONS.md`.

**Eric, with a phone picture of the 1 v 1 tutorial's end page:** "right after it ends, the XP bar happens, but it's grayed out in the background … You don't even realize you're getting XP added because it's hidden … so it's clear, like, that you're focused on the XP happening. So it either needs to wait until this message is done sending or do something else."

What his picture shows: the page is dark but for the lit "Victory! Checkmate." box, the bubble says "Checkmate! You won.", and the rank bar (+21 RP, 66 / 80) has already filled behind the dark.

**The design (director's call):** the end page's sequence waits for its step.
1. While "Checkmate! You won." is up, the rows stand at their old values, still, every box at its full size (nothing shifts later). `EndRewards` already has a "still coming" state for a result that hasn't arrived (`rp.change` / `xp` undefined, components/EndScreen.tsx): give the tutorial's made-up result to it only when the step `points` lights the number and the bars (tutorial/duel/steps.ts: won, points, placements). Prefer that over a new switch. Least code wins.
2. On `points`, once the light has arrived, the number counts and the bar fills in the light, with its usual sounds, while the bubble says a win earns rank points.
3. Somebody who taps on early, goes back a step, or leaves and comes back in the middle sees the end values, never a half-filled bar or a second fill. Skip, Save & exit and reduced motion still work.
4. Look at whether the tutorial's "No XP for this game." / "No coins for this game." lines flash or read oddly while it waits ("still coming" must not show a loading look for long). Fix it if so.
5. **The other tutorials:** check the 50 v 50, Squads, Boss Battle and Battle Tower ones for anything that plays its animation in the dark before its step (XP, rank, coins, a chest, a scoreboard). Same cause, same fix, if it's small. List what you found either way.

**Don't touch** the end page of real games: same look, same timing, same sounds. Don't change any line of text (they have five translations).

**Prove it:** one focused check added to the tutorials' existing e2e spec: on "Checkmate! You won." the rank row stands at its old value; on the next step it rises to the new one. Watch it frame by frame with real taps on a phone (390x844), and look at all eight key sizes (`scripts/key-sizes.mjs`), one sheet on the step where the bar fills. Typecheck, the app's unit tests, the tutorial's specs.

**Hand in:** push to your branch (code and a decision note of about five lines, `docs/decisions/2027-01-01-tutorial-bars-wait.md`; update the area page if it says how the end works), a PR body as a message (short: what changed, what players see, changed checks old → new), and a short clip or 6 to 8 stills of the moment on a page or a stills branch for the director. Don't open a PR.
