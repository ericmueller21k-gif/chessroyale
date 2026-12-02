# Moo's scene: the moon and the landscape appear on the same frame (Opus, high; `characters`/boss presentation; targeted lane)

**Eric, Dec 2:** "Is the moon, when the cow [loads], it still shows the moon first, so you can see the moon before you see the landscape,
and so you can clearly see the moon is just like drawn behind the land, and it should really be making sure that they appear at the exact
same moment. And like that should be an easy thing to just validate and check that they show up at the same frame."

Read `CLAUDE.md`, `.claude/LESSONS.md` (watch any animation frame by frame), Moo's scene (`packages/app/src/characters/moo-horizon.ts`,
`effects/moo.ts`, `moo-icons.ts`, and whatever draws Moo's backdrop), how its pieces load (images, canvases, fonts). Branch
`claude/moo-moon-sync` from origin/main.

**Fix the cause:** find why the moon can be drawn before the land (it loads or is drawn on its own, earlier), and make the scene show
nothing of the backdrop until every layer it needs is ready, then show them together on one frame. Then check the other bosses' backdrops
for the same pattern (a layer that can appear before the rest) and fix any the same way, in one shared place if that's simplest.
**Prove it:** a frame-by-frame check (the frames tooling, `npm run frames:boss`; throttled network and a cold cache) showing the moon and
the land first appear on the same frame, as a focused e2e check in the existing boss spec; typecheck. One still or GIF of the first
frames for Eric. Decision note about five lines. Push; PR body to `notes/pr-body.md`. Don't open PRs or wait on CI. Commits end with only
`Claude-Session: <your session URL>`. American English. Report in 4 lines.
