The Stranger's floor ultimates: two a battle from floor 20, in order, each once

Eric, Dec 14 (on Soul Blade): "also add this to floor 20 and 30 versions of him, at most once per game, but comes 2nd to his gravity ult
in floor 20, comes first at floor 30, on floor 30 he uses 2 of his 3 ults every game and thereafter". Brief: `notes/briefs/stranger-floor-ults.md`.
Decision note: `docs/decisions/2026-12-14-stranger-floor-ults.md`.

## What changed

- **Settings:** `BATTLE_TOWER.bossFloorUltimates.stranger` is now one list per floor of his, in floor order, the last repeating:
  10 `["storm"]`; 20 `["gravity", "soulblade"]`; 30, 50, 70, 90 `["soulblade", "storm"]`; 40, 60, 80 `["soulblade", "gravity"]`.
- **Core:** `floorUltimate` (one word) is replaced by `floorUltimates` (the floor's list). `StrangerState` gains `ultOrder` and the
  `StrangerUlt` type.
- **His rules (`bosses/stranger.ts`):** `ultSetUp` writes the floor's list into his state as the battle starts (`ultOrder`, with
  `ultMax` its count; a test switch's one alone otherwise). `ultInPlay` gives the one at `ults` (or the one under way while `ultAt`
  holds), and `ultsLeft` gives the cap. The warnings, the well and blade steps, `stormWanted`, `ultimateRunning`, the Frostfire hold and
  the view all read these. In a list each ends after its own turn (the storm after its turns), so the meter fills again from empty for
  the next. After the last, the dispatcher's own cap (`ultCapped`) keeps his meter empty and dimmed and refuses the trigger.
- **Docs and words:** the Stranger's row in `docs/areas/bosses.md`, `docs/areas/battle-tower.md`, the internal FAQ (each floor's
  ultimates in order, from the settings; `docs/internal/handbook.md` regenerated) and the players' Handbook line on him.

## What a player sees

- Floor 20: the warning names Gravity Well; after it, his meter fills again and the warning names Soul Blade; after that his meter stays
  empty and dimmed.
- Floor 30 and after: Soul Blade first, then the storm (30, 50, 70, 90) or Gravity Well (40, 60, 80), the same way.
- Floor 10, Boss Battle and the test links behave as before. A test link (`?power=storm`, `gravity`, `soulblade`) brings that one alone
  on any floor.
- The players' Handbook: "From floor 20 his Cyclone replaces Frostfire: one of his pieces becomes three, and only one is real. There he
  also brings two ultimates each battle, one after the other. On floor 20 it's Gravity Well, which pulls pieces toward the middle, and then
  Soul Blade, which takes one of his bishops or knights and one of your rooks off the board. From floor 30 Soul Blade comes first, and
  then his storm or Gravity Well." The key-size sheet of that paragraph is on branch `claude/stranger-floor-ults-sheet`
  (`sheets/stranger-floor-ults-handbook.png`). It wraps cleanly in all eight sizes.

## Lane and tests

Boss lane (his powers' wiring). Because `settings.ts` and `tower.ts` changed (a shared foundation), the PR's e2e runs every spec.
Its own specs: `e2e/stranger.spec.ts` (one test title only: Soul Blade is no longer "on no floor yet") and `e2e/boss-smoke.spec.ts`.
The quick review pass by a fresh helper is the director's to start.

Run locally: the typecheck (all packages); unit tests `packages/chess/test/stranger-floor-ults.test.ts` (new, 9),
`stranger.test.ts`, `stranger-soulblade.test.ts`, `stranger-cyclone.test.ts`, `boss-kit.test.ts` (56),
`packages/app/test/stranger.test.ts`, `tower-boss-screens.test.ts`, `tower-banter.test.ts`, `packages/core/test/tower.test.ts`,
`packages/server/test/stranger-lobby.test.ts`, `boss-check.test.ts`, `packages/anticheat/test/boss-guard.test.ts`. All pass.

New checks (`stranger-floor-ults.test.ts`): each floor's list from 10 to 90 (and the last repeating); what a battle starts with
(`ultOrder`, `ultMax`, test switches); `ultInPlay` and `ultsLeft`. In real floor battles, with his meter filled the usual way: floor 20
warns and brings Gravity Well, then warns and brings Soul Blade, then nothing (meter 0 and dimmed, the trigger refuses); floor 30 Soul
Blade then the storm; floor 40 Soul Blade then Gravity Well. The view names the next one. He plays his move in the same turn Soul Blade
lands. A battle restored after the first brings the second, then none. With no bishop or knight of his, nothing comes on floor 30: the
storm waits for Soul Blade.

Changed checks (old → new); no guard test of `docs/rules/eric.md` changed:
- `stranger.test.ts`, "which ultimate on which floor" → "which ultimate comes first on which floor". Old: `floorUltimate` null on 10, 30,
  50, 70, 90 and "gravity" on 20, 40, 60, 80; floor 40's battle "gravity", floor 30's "storm". New: floor 10 `["storm"]`, 20 starts with
  gravity, 30 to 90 start with soulblade; floor 40's and 30's battles start with soulblade; a test switch wins on floor 30.
- `stranger-cyclone.test.ts`, the passive-by-floor test: `floorUltimate(20)` "gravity" → `floorUltimates(20)` `["gravity", "soulblade"]`;
  `floorUltimate(30)` null → `floorUltimates(30)` `["soulblade", "storm"]`.
- `stranger-soulblade.test.ts`, "which battles bring it": old, on no floor (and a made-up list of three would put it on 30); new, on
  every floor of his from 20 and not on 10, with floor 20's and 30's battles starting with their lists.

## Notes for the director

- **Soul Blade blocking:** no sim. Estimate over the repo's 10,187 master positions: a pair fits in 99% with 30 to 32 pieces, 97% with
  26 to 29 and 90% with 22 to 25. Those positions skew early, so blocking needs his bishops and knights (or your rooks) gone before his
  meter first fills. That should be rare, so I kept the order.
- **Found, not changed:** in a storm-alone battle (floor 10, Boss Battle), his Frostfire never strikes again after his second storm. The
  last storm's warning is never cleared and `stormHolds` reads any warning as "hold". Two seeded floor-10 battles had no strike in the 50
  turns after it. Floor 10 was to stay unchanged, so it's yours to call.
- **Left as before:** his card's power words and the tower's floor screens (`power-words.ts`) still name only his storm.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtz8uQ3TqzQu5oSGKy
