**Needs Eric's OK: it edits a guard test** (docs/rules/eric.md, "Your pawn and every figure are always drawn sharp"). Fixes the sharp-pawn flake from PR #1471's run (town-street-render.spec.ts:906, desktop). The pawn was sharp. The check compared a screenshot with the ride's picture from a later frame, and the chirp's idle frames hide different parts of the pawn (their own grey is 1.01 to 1.14).

**What changed:** the box, the screenshot and the picture are read from one held frame (townHeld). Test only; nothing a player sees. With the frame held, drawn/own was 0.937 to 0.955 in 48 samples across all 10 idle frames (nearest at 0.94x; a filtered pawn would be near 1.8). 20/20 repeats pass (before: 1 in 10 failed).

**Checks changed (old → new):** the grey check compared a screenshot with a picture read about 2 s later → both from one held frame. The thresholds (≤ 1.3 own; drawn ≤ own × 1.05; 0.5 < px < 1) are unchanged.

**Docs:** docs/decisions/2026-12-18-sharp-pawn-check-one-frame.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
