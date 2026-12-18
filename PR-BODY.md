## What changed

The token dungeon, an admin-only prototype at `/dungeon-tokens` beside the walking Holiday Dungeon (Eric, Dec 18). A winding Christmas path drawn on the town's 3D engine, with a tray of round piece tokens in the corner (pawn, knight, bishop, rook, queen, king; unlimited for now). Tap a token and the tiles that piece can legally reach glow; tap one and your pawn slides there (a knight hops), using the token. A minion's sight line ends a move on its first tile: the "!", it walks up beside you, and **Fight** starts a solo boss battle (Ginger as the stand-in, at the minion's Maia rating). Back in the dungeon, a win leaves you where you stopped; a loss puts you back where the move started, token refunded. Progress is kept on this device.

- New: `packages/app/src/dungeon-tokens/` (`rules.ts` pure `reachable` / `route` / `stopOf`, `map.ts`, `state.ts`, `world.ts`, `art.ts`, `DungeonTokens.tsx`, CSS); `DUNGEON_TOKENS` in settings; `App.tsx` shows the page at `/dungeon-tokens` and wires its fights (`startSolo`'s `dungeon` option, "Back to the dungeon").
- The `matchChallenges` hook is left on `FightAsk` for claude/match-challenges.
- Docs: `docs/areas/dungeon-tokens.md`, `docs/decisions/2026-12-18-dungeon-tokens.md`.

## Player-visible changes

None outside the admin address `/dungeon-tokens` (shown where the test switches count: admins on the live site).

## Checks

- New: `packages/app/test/dungeon-tokens.test.ts` (15: every piece's tiles, the stop rule, tokens, a fight's result).
- New: `e2e/dungeon-tokens.spec.ts` (phone and computer: tokens glow, a tap moves you, Jingle stops a rook on his line's first tile, the fight and back). New area in `e2e/areas.json`.
- New: `e2e/perf.spec.ts`, "the token dungeon on a slow phone…" (`@perf`, phone).
- No existing check changed or removed; no guard test touched.

Stills (key-size sheets): branch `claude/dungeon-tokens-stills`, `stills/`.

Lane: targeted (a new admin-only screen with logic).
