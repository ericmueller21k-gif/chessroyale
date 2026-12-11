Title: No stock emoji on screen: our own pixel pictures everywhere (Glyph)

Eric, Dec 4: "I just want to make sure it wasn't like a stock fire emoji you used, because that'd be shit."

**What changed for players**
- Every emoji the app showed is now our own drawing, through one component (`components/Glyph.tsx`): 27 new 12 × 12 pixel drawings in the
  chat emoji's style (`glyph-art.ts`), the chat's crown/trophy/clock/knight/rook/happy pawn reused, and the game's own bolt, flame and Dice Block.
- Where: the God King's lines, charges and Last Stand card; power-up marks (dock, move list, scoreboard, Top 3 hint); the move clock; the
  augment vote; Final's "out"; boss lines (beat him, struck down, burn); admin tools (bolt, fish, trophy, brain); Squads' bot seat; the report
  sheet; Settings' rows; the mute button; the icon builder's tools; Home's boss menu (dice, skulls) and lock; Results' trophy/medal/pawn;
  crates' shiny mark; chat picks' lock; the live window's skulls.
- Player icons: the default ♟ and old accounts' emoji icons (the server's 16) draw as ours.
- A brilliant move reads "!!" (‼ can show as a red emoji on iPhones). Kept as text: ▶ ↩ ♥ ™ and plain marks (✕ ✓ → ★).
- Nothing moves: a glyph is an emoji's size with its box trimmed so no line grows (measured: Settings rows 48 px and report kinds 58/48 px,
  before = after, phone and laptop). Accessible names kept (aria-label/title); new labels where an emoji was read aloud.
- No new text, except the screen-reader names "power-up(s)", "shiny", "Threat N", "the gear".

**Changed checks (old → new)**
- `e2e/boss-dock.spec.ts`: computer tools `toHaveText("⚡")`/`("🐟")` → `[data-glyph=bolt]`/`[data-glyph=fish]` visible.
- `e2e/battle-tower.spec.ts` (Crystal Ball test, not the guard): `getByText("⚡ Top 3")` → `getByText("Top 3", { exact: true })`.
- `e2e/votes.spec.ts` (Bullet 3+2, not the guard): clock note `"⏱ 10 s"` → `"10 s"` (trimmed).
- `e2e/crowd-scoring.spec.ts`: shoutout text `/‼\s*\+1/` → `/!!\s*\+1/`.
- Added: `boss-result` no skull/trophy glyph; `boss-select` no glyph in `.bs-level`; `boss-bar` counts skull glyphs as skulls.
- New guard (unit, `packages/app/test/chat-emoji.test.ts`): fails on any emoji character in `packages/app/src` outside comments and `src/dev/`,
  allow-list ▶ ↩ ♥ ™; every drawing 12 × 12 in the palette; each of the 16 old icons has its own drawing.

**Tests:** typecheck clean; all app unit tests pass locally (250 files, 3590 tests). Stills on `stills/stock-emoji-out` (before/after: Settings,
report sheet, Boss alone menu, phone and laptop; an emoji-vs-ours sheet light and dark; the drawings).
Not shot in a live match (the dev server's battle didn't reach play in 90 s): the comparison sheet covers those lines.

Lane: targeted (markup, CSS and small art; no game logic). Decision: docs/decisions/2026-12-11-stock-emoji-out.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvV9SzqyoJV4HGx9sB
