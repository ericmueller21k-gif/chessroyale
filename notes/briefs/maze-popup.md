# Brief: the maze's one-off messages pop up in the middle of the screen

**Eric, Dec 20 (verbatim), with a screenshot of the token maze showing "The present held 2 pawn tokens." in the line under the title:**
"these kind of pop-ups where like when you open a present and stuff needs to be just like in the center of the screen. I think the format
can stay the same is fine, but yeah, it should be in the center. Maybe a bit boxier."
Screenshot: `notes/briefs/maze-popup-eric.png` (branch claude/director-notes).

**Code:** `packages/app/src/dungeon-tokens/DungeonTokens.tsx` (the line `.dt-line`, about line 829; the present's words at line ~106) and its CSS.
Read `docs/areas/dungeon-tokens.md`, CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/writing.md`, `docs/rules/eric.md` first. Run
`node scripts/impact.mjs` on the files you plan to change.

**What to build**
- One-off event messages (a present opened: tokens, coal, a life or whatever it holds; and the other one-off news of the same kind,
  e.g. a minion beaten, a token found: you judge which are "events" and list them in the PR) show as a pop-up in the middle of the
  screen: the same dark see-through style and white text as today's line, but a boxier card (larger padding, a squarer, smaller corner
  radius, a little bigger text), centered on the screen. It appears, stays about 2 to 2.5 s (a setting in `DUNGEON_TOKENS`,
  packages/core/src/settings.ts), then fades. It never takes taps (pointer-events: none) and never blocks a move.
- The standing line under the title (the instructions, "Tap a token...", the spotted line, etc.) stays where it is: Eric's
  "nothing hidden, nothing shifts" rule. Decide whether the line keeps showing the last instruction while the pop-up shows (it must not
  jump or change size). Record the call in the decision note.
- Simple beats flashy: reuse an existing pop/fade animation in the app if there is one.
- Check it doesn't sit over the pawn in a way that hides what you need (the camera keeps the pawn at `DUNGEON_TOKENS.youAt`); if the true
  center covers the pawn, nudge it up a little and say so.

**Lane:** light/targeted UI. Checks: typecheck; the dungeon-tokens unit tests you touch; one focused check added to
`e2e/dungeon-tokens.spec.ts` (opening a present shows the centered pop-up with the right words, then it goes; the standing line keeps its
size). Fix any existing e2e check that read the present's words from `.dt-line` and list it under "Checks changed".
**Every key size:** look at the maze with the pop-up showing at every key size (`node scripts/key-sizes.mjs <out.png> <path> --wait <sel>`
or a Playwright script; serve with `npx wrangler dev --var TEST_SWITCHES:1 --port 8787 --enable-containers=false`, stop it after). Check
each cell by eye. Don't commit images.

**Rules:** American English. Decision note `docs/decisions/2026-12-20-maze-popup.md` under 250 words. Update the area page. Commits end only
with your `Claude-Session:` line, no Co-Authored-By. Branch `claude/maze-popup` from origin/main; push at each real step. Never force-push,
push empty commits or rebase a pushed branch. Never list processes, inspect /proc or the environment, print env vars, read auth/config
files, or call session/agent tools other than the final report. Don't open a PR.

**Report** with send_message to session_id "@parent": what you built, the checks run, anything unsure, and the PR body (what changed,
player-visible, checks changed old → new, lane). I take the stills for Eric myself.
