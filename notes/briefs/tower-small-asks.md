# Three of Eric's small tower asks: check each, fix what's still wrong

Effort high (a boss line's timing and the tower's screens; Eric sees all three). Opus. Push WIP at each real step. Boss lane for #1.

Each is in notes/ASKS.md as "unverified": first find out whether it's still wrong on main today, then fix only what is.
1. **Big Boy's line after his block toss (Eric, Nov 27):** "when he throws his blocks onto the board, he says something, because he jumps
   down and throws a block, but then his chat box moves... wait to have him say something until after he throws it." The old brief is
   item 2 of `notes/briefs/tower-entrances-bigboy-line.md` (its Stranger half shipped in #1029; no PR found for Big Boy's). His text box
   follows his figure as he jumps: give the block moment a `lineAt` at the end of the toss (his figure back at rest: read the toss
   animation's length), so the box never moves while it shows. Check his other jumping moments (the stack, the Big Bounce) the same way.
2. **Tower result: "Victory" and "Floor cleared" look off-center (Eric, Dec 10).** Check the floor's result screen in every key size and
   center them. #1349 reworked only its tickets part.
3. **The Battle Tower's sign changes text size as you walk (Eric, Dec 6):** "draw it on the banner so it scales with the building." The
   3D town (#1333) may have fixed it: check by walking toward and away from the tower on a phone and a computer. If the words still
   change size against the building, draw them on the banner.

For each: say in the PR body what you found on main (still wrong or already fixed, with a still), and what you changed. One focused
check each in existing specs for what you fix (not new spec files); the boss kit for #1. One key-sizes sheet for #2
(`node scripts/key-sizes.mjs`). Keep every check; list changed checks old -> new. Watch #1 frame by frame (`npm run frames:boss`).

Before you start: `node scripts/impact.mjs <the files you plan to change>`; before pushing, `node scripts/impact.mjs --diff`.
Lane: boss (targeted plus the boss kit). Branch: `git fetch origin main && git checkout -B claude/tower-small-asks origin/main`. PR body
at most 35 lines to `notes/pr-body-tower-small-asks.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch).
Then report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five lines. Stills on a
`stills/tower-small-asks` branch. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Commit messages end only
with your Claude-Session line. American English.
