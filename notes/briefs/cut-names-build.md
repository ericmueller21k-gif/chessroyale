# Build: the 50 v 50 cut's names (the stack, the second tap, one slash), from the approved mockup

Effort high (animation and timing on a core mode's screen). Opus. Targeted lane (the crowd area's specs; the PR lists them). Push WIP at
each real step.

## Eric
Dec 12, on the mockup videos: "The cut is slick yea, good to go." His words that set it: `notes/briefs/cut-names-mockup.md`. The
mockup's report (read it whole): `notes/mockup-cut-names-report.md`. Mockup code: branch `claude/cut-names-mockup` (459721c9:
`packages/app/src/dev/cut-names-mockup.tsx`, `packages/app/cut-names-mockup.html`); videos and sheets on `stills/cut-names-mockup`.
Build it as shown. Logic of who goes out and when doesn't change; only the look of the names.

## The calls already made (director, Dec 12; Eric approved the mockup with these on the table)
1. Short screens (360 x 640, 900 x 700): shrink the pawn grid there so the pile has room for its rows; a 32-name pile must stay
   readable (no heap where only the top row reads). Show the result at those sizes in the sheet.
2. When you're out (today's CutOut view): keep that view, and put the same pile and slash under it (your own gold slab among them).
3. Phones: names cut at about 9 characters (4 slabs a row), as in the mockup.
4. Sounds start from the animations' own clock (animationstart / the animation's timeline), not plain timers: the mockup found CSS
   began ~100 ms after render.

## Where
`packages/app/src/screens/Crowd.tsx` (the cut screen `.crowd-cut`, `.cut-out` today), `components/Gavel.tsx`, `styles.css` ("The cut as
a judgment"). Online 50 v 50 and solo both. Reuse the mockup's CSS and timing; delete the mockup page and its areas.json line once the
real screen has it (or keep it only if it stays a dev preview: your call, say which). Fits in today's stage break (`stageBreakSeconds`);
reduced motion: the end state at once, as today.

## Rules
- Nothing shifts: the verdict line and the pile's room are fixed from the first frame; nothing pushes the board area.
- Every key size, and online and solo, through and out: the key-sizes sheet of the stacked and the slash moments (1, 10, 32 out), each
  cell looked at. Watch it frame by frame (`npm run frames:boss`-style real frames, or the mockup's ?at=). Normal CPU speed only.
- Keep every existing check of the cut (crowd.spec "the cut lists whole rows of names" etc.); change only what the new markup needs and
  list each changed check old -> new. One focused check of the new pile (e.g. every name out is on the pile, none shifts the board).
- Simple beats flashy: CSS animations, no new libraries.

Before you start: `node scripts/impact.mjs <real paths>`; before pushing, `node scripts/impact.mjs --diff`.
Branch: `git fetch origin main && git checkout -B claude/cut-names origin/main` (bring the mockup's files over from
claude/cut-names-mockup as needed). PR body at most 35 lines to `notes/pr-body-cut-names.md` on claude/director-notes, with one video
per platform (phone, computer) on `stills/cut-names`. Then report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message.
A decision note of about five lines. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Commit messages end only
with your Claude-Session line. American English.
