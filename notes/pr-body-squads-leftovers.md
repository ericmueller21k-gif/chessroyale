Squads leftovers: the vote heading, the Mercenary final's coins line, the free pill, and the small window's strip names. CSS only, built on #1488 (merge that first).

**What changed**
- The vote heading is 16 px under 375 px wide, so "How do the boards start?" is whole at 360 × 640 beside the test controls. The top line keeps its 36 px and the board doesn't move.
- In a Mercenary final on a phone or tablet, the coins line is on screen. It was at 702–717 at 360 × 640 and 1068–1083 at 768 × 1024, and now ends at 609 and 996.
  - The board is `--app-h` − 392 px, or − 436 at 650 px tall and under: 204 px at 640 (Classic's final is 268). That leaves room for three Copy buttons and a two-line shield note.
  - Lock in and Block share a row in a one-column card. On the tablet, Block sits under Lock in beside the list. Lock in stays on screen at every size.
- On a phone the free pill stays on one line ("free 17.5" wrapped at 360, 390 and 430). It is 10 px and keeps its 52 px box.
- From 900 to 1099 px wide, the strip has two rows of four with names at 11 px. Five of eight names were cut at 900 × 700. The strip's top stays put, and in the votes' top line each name sits beside its "–", so the line keeps its 42 px.

**Changed checks (old → new), `e2e/squads-play.spec.ts`**
- "the final" now runs for Classic and for Mercenary (two tests). Mercenary starts at the Start vote, and its heading must be whole at 360 × 640. testLobby checks every first heading is whole.
- The final's fit loop: [360×640, 1024×768] → [360×640, 768×1024, 1024×768]. New checks: the coins line on screen (Mercenary), every strip name whole, and the free pill on one line.
- "a small window (900 px)": adds fits(), so every strip name is whole.
- No guard test from eric.md changed.

**Tests:** typecheck; squads-play.spec on both projects (9 passed, 1 skipped); desktop-board.spec's Squads tests on both projects. Stills: `claude/squads-leftovers-stills` (before and after, every key size).
**Lane:** light (CSS and layout; one focused check extended).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
