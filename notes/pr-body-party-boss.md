**Boss Battle with two bots: you see their picks, and every color on a shared move**

Boss Battle was played with two bots beside you: every boss, every key size, whole games to the end page.

**What changes for players**
- **Your bots' picks show as they make them,** a check and an arrow in their color. They showed "…" until you moved, next to "2/3 picked". A pick a bot makes with a power-up is the engine's best move, so its check shows and its arrow waits for your pick.
- **Teammates on the same move share one arrow with every color in it,** in the Battle Tower's parties too. Only the last color showed.
- **The bots' rating sliders are wider** on a small phone and in a small window. They were too narrow to set well.

**New text:** none.

**How:** `livePicks()` answers during your turn in solo's party (`solo.ts`), with no move for a power-up pick; `drawArrows` gives each arrow its width; `.bs-bots` has a least width.

**Stored data:** the battle kept on the device has one new optional field, `planned`: the bots' picks, so a reload shows the same ones. A battle kept before this still resumes.

**Changed checks (old → new):** none changed or removed. Added:
- `e2e/boss-party.spec.ts` (a guard file: two checks added): both picks show before you move, a power-up pick only as a check; the sliders' width at every key size.
- `solo-score`, `solo-resume` (two) and `board-logic` unit tests: new cases.

**Tests:** the whole `packages/app` and `packages/chess` test folders and `boss-party.spec.ts`'s two changed tests pass here; the slider and power-up checks fail without their fixes. Types are clean. CI runs once the PR is open.

**Lane:** targeted. `OwnBoard.tsx` is touched, so CI runs every spec. `claude/1v1-feel` and `claude/board-per-color` change it too.

**Stills:** `stills/party-boss`. **Report:** `notes/party-test-boss.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrpm3AmvSPvDX1nSq2
