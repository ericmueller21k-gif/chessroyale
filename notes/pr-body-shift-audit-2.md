# The shift audit's open findings: six containers keep one size

Eric's standing rule (Oct 18, 25): nothing hidden, nothing shifts. #1366's audit left six containers that changed size. Each is fixed
with CSS and a little markup, and there is no new logic.

**What players see**
- **50 v 50:** the clock pill over the board keeps the seconds' place with a gray "–" in the reveal. It was 32 px narrower without
  the seconds, and 8 px narrower once your bank went under 10:00.
- **1 v 1 on a computer:** the "Your move" chip is always 180 px wide, centered, and stays (empty) through the overlay. It was 88 to
  172 px wide, so your name's room changed every move. The mode line is at least as wide as "1 v 1 · Classic chess".
- **Squads, 900 to 1099 px:** the squads strip now sits over the panel. Before, it was under the panel and jumped 94 px when the
  rules line was swapped for your duty card. From 1100 px nothing changes.
- **Squads on a computer:** each squad's clock in the left column keeps the ▼▼ room. It widened 11 to 12 px.
- **Boss dock:** a tall boss face in the status line is fitted inside the line's 18 px. The line used to grow 3 to 4 px.
- **Boss bar:** the level arrow (↑↓) sits just right of the number, out of the line. It widened the name column, and the
  prop room moved 5 px.

**Sweep (#1366's tool, every key size), before → after:** clock pill 32 → 0 px · 1 v 1 chip 84 → 0 · name room 173 → 0 ·
mode line 30 → 0 (the words change inside a fixed box) · Squads strip 94 → 0 · Squads row clocks 12 → 0 · prop room 5 → 0. The dock
line was 3 px before; in the after sweep it was 4 px with an earlier fix, which I replaced. The tower boss is random, and a rerun
didn't hit that face, so this last fix isn't proven by a sweep yet.
Still open: on phones the Squads panel itself changes height (48 ↔ 147 px), but it is at the foot of the screen, so nothing under it moves.

**Changed checks, old → new**
- `e2e/match-screen.spec.ts`, the board's clock through the reveal: `/^\d+:\d\d$/` → `/^–\s*\d+:\d\d$/`. Added: the pill's width in
  the reveal equals your move's, within 1 px.
- `e2e/squads-play.spec.ts`, new test: at 900 × 700 the strip's top stays within 1 px from the bracket to your duty. It fails on main
  (94 px) and passes here.
None removed, and no eric.md guard was changed.

**Lane:** light/targeted. The markup is in `BoardClock.tsx` and `Duel.tsx`. Key-size sheets: branch `stills/shift-audit-2`. Docs:
`docs/areas/screen-containers.md`, `docs/decisions/2026-12-11-shift-audit-2.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv7J3gBvhrmQ2GaWv2
