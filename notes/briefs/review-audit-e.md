# Quick review: PR #1302, audit E (targeted lane, ~30 min, read-only)

You're a fresh reviewer for the HunChess director. Read CLAUDE.md (American English), `.claude/LESSONS.md`, docs/areas/board.md and
docs/areas/town-square.md. Review branch `claude/audit-e-board-town` against main (`git diff origin/main...origin/claude/audit-e-board-town`).
PR body: notes/pr-body-audit-e.md on claude/director-notes; triage: notes/audit-pass3-triage.md section E.

ONE pass, no fuzz marathons, don't change code. Focus, in order:
- OwnBoard.tsx / logic.ts (item 39, the promotion picker): it's on every board (solo, online, boss raids, Crowd votes, the tower, premoves,
  the town's tables). Can a legit promotion now be lost: the picker closing on a re-render that isn't a real position change (a new
  `arrows` array, a clock tick, a boss view update, a vote count), a premove promotion, a Crowd vote's promotion, a promotion on the
  last second? Does "a tap on the board around its pieces cancels it" swallow a tap meant for a square? Does the pawn really go back
  (no ghost)? Escape listener cleanup.
- sound.ts / music.ts (45): can a theme still in use be forgotten (music stops or plays silence)? Two rooms/battles in a row, a battle's
  `next` said twice, returning to the same door.
- Town.tsx (44) `drawable()` gate shared with the frame loop: can the town stay blank after a context restore or after leaving a
  building? paint-gl.ts (38) looks right?
Run the touched unit tests once (`npx vitest run packages/app/test/board-logic.test.ts packages/app/test/music.test.ts packages/app/test/sound-return.test.ts packages/app/test/town-gl-quads.test.ts packages/app/test/keydown-layout-effect.test.ts`).

Write the verdict to notes/review-audit-e.md on claude/director-notes (MERGE / MERGE AFTER FIXES / HOLD; Blocker, Major, Minor with
file:line and a concrete failing case each; "Checked and fine"). Commit ending only with
`Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`, push. Don't message the director; it reads the branch.
