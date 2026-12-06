# Quick review: PR #1301, audit B (boss lane, ~30 min, read-only)

You're a fresh reviewer for the HunChess director. Read CLAUDE.md (American English), `.claude/LESSONS.md`, docs/areas/bosses.md and
docs/areas/battle-tower.md. Then review branch `claude/audit-b-tower-bosses` against main (`git diff origin/main...origin/claude/audit-b-tower-bosses`).
The PR body is notes/pr-body-audit-b.md on claude/director-notes; the triage is notes/audit-pass3-triage.md section B.

Boss lane: ONE quick pass, no fuzz marathons, no fix loop. Don't change code. Focus:
- runner.ts: `holdsFocus` now checked on every boss, the boss who just moved first, and the refocus after a crowd turn's setup and after a
  held step ends. Can focus get stuck, ping-pong, or skip a boss's turn on 1-boss raids, God King fights, and 2-3 boss tower floors?
  Do solo (`packages/app/src/solo.ts`), net and server read the boss in focus the same way?
- carrots/hopper: another boss's move counting as a race move; `standingOn` with a side.
- bigboy `<=`; hollow `sureExtraMoveFrom` (seeded stand-in deterministic on host and server? same on solo and online?).
- Anything a player sees changing outside the tower (Hollow everywhere).
Run the touched unit tests once (`npx vitest run packages/chess/test/several-bosses.test.ts packages/chess/test/hollow.test.ts packages/chess/test/bigboy.test.ts packages/server/test/boss-powers-lobby.test.ts packages/chess/test/boss-kit.test.ts`).

Write the verdict to notes/review-audit-b.md on claude/director-notes (MERGE / MERGE AFTER FIXES / HOLD; Blocker, Major, Minor with
file:line and a concrete failing case each; "Checked and fine"). Commit ending only with
`Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`, push. Don't message the director; it reads the branch.
