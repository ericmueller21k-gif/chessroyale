# Dungeon, token version (admin-only prototype) — Eric, Dec 18

Eric's words (verbatim): "I think I wanna try to make the dungeons cooler using this concept let's build both and have a switch test or a
separate url admin only for this version, the pieces on the ground like you said, but also now you have a small thing in the corner which
shows your pieces in circle token style like a pawn token X3, bishop x2 etc. when you tap on one it highlights the tiles you can legally go
to, then when you tap that tile it takes you there and consumes the token, for now just make it unlimited of each but I think we will make
the challenge come in the form of limited pieces and needed to defeat the mini dudes with certain rules to obtain more of a piece ...
One rule when a mini stops you to fight, it ends your move so ie you queen 5 spaces ahead but the mini boss is 1 space ahead, after you
beat him you are right where you stopped, so there's strategy in using pieces smartly."

"Both": Duet (another session) builds the walking dungeon from docs/briefs/holiday-dungeon.md and
docs/decisions/2026-12-17-holiday-dungeon-plan.md. This is the second version, side by side, admin-only, so Eric can compare.

## Build (branch claude/dungeon-tokens)
- **Where:** an admin-only address (e.g. `/dungeon-tokens`, gated the way `/sizes` is). Nothing changes for players or the town.
- **The map:** a small winding path on the chess-tile grid, Christmas themed, built on the 3D world engine (`packages/app/src/world/`,
  `docs/areas/world-engine.md`; a world is data, `WorldData`). Reuse the town's camera math (`town/camera.ts` View/proj/pickSquare) and
  `Walker` as the plan's finding 3 says; don't touch the town's own plan. Keep it light: only what the screen shows is built (Eric on Duet's
  still: no forest of trees nobody sees). Stretches a bit longer, so you travel to the next minion. 3 or 4 minions on the path, each with a
  sight line (tiles), and a goal tile.
- **Moving = tokens.** A tray in a corner (HunChess theme; round tokens, one per piece: pawn, knight, bishop, rook, queen, king, each with a
  count; for now "∞"). Tap a token → the tiles that piece can legally reach from your tile glow (sliders stop at blocked tiles: trees,
  walls, the path's edge; the knight jumps). Tap a glowing tile → your pawn moves there (reuse a walk/slide animation), the token is used.
  Tap the token again or elsewhere to cancel. Moves are a list of reachable tiles (`reachable(piece, from, map)`, pure, unit-tested), so
  counts and rewards plug in later.
- **Director's calls (record them; Eric can flip any):** pawn = one tile forward or sideways along the path (never back); king = one tile
  any direction and always free (never consumed), so you can never be stuck; knight jumps don't pass through tiles, so a knight can hop a
  sight line (a minion's fight is skipped only if you land outside its line).
- **Minion stop rule:** a move that enters a minion's sight line ends on the first tile in it; the "!" and the minion walking up, then the
  match. After a win you stay on that tile. After a loss, you're back on the tile you moved from (token refunded).
- **The match:** start the existing solo boss-style match against a Maia minion (Duet's plan names the path; if it isn't built, use the
  current solo start with a roster boss as a stand-in). It takes the challenges from the companion PR (claude/match-challenges,
  `matchChallenges` option) when that lands; until then, no challenges.
- Progress lives in this device only (prototype).

## Checks
typecheck; unit tests for `reachable` and the stop rule; one e2e spec (new area: add its paths to e2e/areas.json): tap a token, the right
tiles glow, tap one, you move, a minion stops you on the first tile of its line. Key-size sheet of the map with the tray at the end
(`node scripts/key-sizes.mjs <out> /dungeon-tokens`), pushed to claude/dungeon-tokens-stills.

## Eric, Dec 18 (later): replaces the director's calls where they differ
- "No skipping minions": the stop rule runs on the walked tiles for every piece, the knight too.
- "If you lose, you lose the whole challenge. Actually let's add one extra life for this game." One extra life per run; a second loss resets the run.
- "Your guy doesn't run diagonally": a diagonal move walks as a staircase with the town's four-way walking.
- Presents (random contents at set rates, several bad ones) and obstacles (snowbanks, fences, ice).
- One golden present behind an extra side boss (always 1800+): a random boss crate, one per account per dungeon, ever. Prototype shows it;
  the real grant is a server function (full lane) when the dungeon goes live.
- **Eric, Dec 18: "I'm deciding that this mode is going to be the default mode. I think it makes more sense now when we add dead ends and
  stuff that it actually becomes a challenge."** The token maze is the dungeon's movement; no walking map. This module is what the dungeon
  uses; Duet plugs its gate, minions, matches and Santa into it.
