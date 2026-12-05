# PR #1279 follow-ups: the result row (Opus, medium)

Branch `claude/flake-last-stand-gap` (PR #1279, head 0451937b): push to it; merge main in if needed (no rebase or force-push).
#1279 made the boss result row keep room for every figure the end beat plays (the draw's smug/taunt). Its helper found two more
things on the same row, already on main; fix them in this PR (Eric's rule: 16 px between the boss and your pawn, and a 16 px screen
gutter, docs/rules/eric.md):
1. The level-up hop: with a level-up (`xp=990` in `scripts/frames-boss-result.mjs`), your pawn's art box widens during the hop and the
   gap dips to 7–15 px on a draw for several bosses (Birdie 7.2, Zebra 7.4, Alfil 7.5, Sawyer 7.8, Folio 9.5, Golem 11.3, others 13.8–14.4).
   Probably `.you-pawn-hop`. Find why the box widens and keep the gap at 16 or more through the hop, for every boss, win/loss/draw.
2. Wrangler's taunt paints 14 px from the screen's left edge at 390 px (the spec measures his box, not his pixels). Keep his painted
   pixels inside the 16 px gutter.
Then the key-sizes sheet for the result row (`node scripts/key-sizes.mjs <out.png> <path>`, a boss draw with a level-up), pushed to
`claude/director-notes` under `notes/assets/result-row/`. Prove it with `frames-boss-result.mjs` (every boss, draw, with and without the
hop) and `formats.spec.ts:235` on phone, `--repeat-each 3 --retries 0`. Light/targeted lane: one focused check in an existing spec if a
check is missing. Commit messages end only with `Claude-Session: <your session URL>`. Report: head, what changed, numbers before/after,
lines for the PR body (player-visible, checks changed old → new).
