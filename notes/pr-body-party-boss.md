**Boss Battle with two bots: you see their picks, and every color on a shared move**

Boss Battle was played with two bots beside you: every boss, every key size, whole games to the end page.

**What changes for players**
- **Your bots' picks show as they make them,** a check and an arrow in their color. They showed "…" until you moved, next to "2/3 picked".
- **Teammates on the same move share one arrow with every color in it,** in the Battle Tower's parties too. Only the last color showed.
- **The bots' rating sliders are wider** on a small phone and in a small window. They were too narrow to set well.
- **The Last Stand's power-ups go to you and not your bots.** A bot's power-up plays the engine's best move, and its arrow would now show you that.

**New text:** none for players. One sentence in the internal handbook.

**How:** `livePicks()` answers during your turn in solo's party (`solo.ts`); `drawArrows` gives each arrow its width; `.bs-bots` has a least width.

**Stored data:** the battle kept on the device has one new optional field, `planned`: the bots' picks, so a reload shows the same ones. A battle kept before this still resumes.

**Changed checks (old → new):** none changed or removed. Added:
- `e2e/boss-party.spec.ts` (a guard file: two checks added): both picks show before you move; the sliders' width at every key size.
- `solo-score`, `solo-resume`, `board-logic` and `last-stand` unit tests: one new case or more each.

**Tests:** the new unit cases and `boss-party.spec.ts`'s two changed tests pass here; the slider and Last Stand checks fail without their fixes. Types are clean. CI runs once the PR is open.

**Lane:** targeted. `OwnBoard.tsx` is touched, so CI runs every spec. `claude/1v1-feel` and `claude/board-per-color` change it too.

**Stills:** `stills/party-boss`. **Report, with what's left to decide:** `notes/party-test-boss.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrpm3AmvSPvDX1nSq2
