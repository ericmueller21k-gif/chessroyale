# No stock emoji on screen: our own pictures (Dec 11, 2026)

- **Eric, Dec 4:** "I just want to make sure it wasn't like a stock fire emoji you used, because that'd be shit."
- **The call:** every emoji the app showed is now ours, drawn by one component (`components/Glyph.tsx`): 12 × 12 pixel drawings in the chat
  emoji's style (`glyph-art.ts`), the chat's own crown, trophy, clock, knight, rook and happy pawn, and the game's bolt, flame and Dice Block.
  Old accounts' emoji icons (and the default ♟) draw as ours too. A brilliant move reads "!!" (‼ can show as a red emoji on a phone).
- **Kept as text:** ▶ ↩ ♥ ™ and the plain marks (✕ ✓ → ★): they read as type. A glyph is an emoji's size, its box trimmed so no line grows.
- **Guard:** `packages/app/test/chat-emoji.test.ts` fails on any emoji character in the app's code outside comments and `src/dev/`.
