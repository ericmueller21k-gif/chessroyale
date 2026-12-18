# The holiday dungeon's minions

Lane: the director. The dungeon's map, its tokens and the moment a minion stops your move are the token maze's
(`packages/app/src/dungeon-tokens/`, its own page). This page is the minions themselves: who they are, how one plays a match and
where its art and lines are. The plan: [2026-12-17-holiday-dungeon-plan.md](../decisions/2026-12-17-holiday-dungeon-plan.md); what
changed from it: [2026-12-18-dungeon-minions.md](../decisions/2026-12-18-dungeon-minions.md).

## How it works today

- **A minion is a boss with no powers.** Four entries on the boss roster (`packages/core/src/boss.ts`) carry `minion: true` and
  `powers: null`: `gingerbread-man`, `little-snowman`, `little-reindeer`, and the mini boss `abominable-snowman`.
- **Met only by id.** `isPlayable` needs powers, so a minion is in no menu, no random pick, no tower deal, no guest list, no unlock,
  no token drop and no dice face. `chooseBoss(roll, id)` gives a minion when its id is asked for (`isMinion`), and only then.
- **Its match is a solo boss battle.** The caller starts a battle with the minion's id as `bossId` and its strength as
  `bossAloneMaia` (the maze: `startSolo("raid", { dungeon })`). The runner plays it like any boss battle with every power step
  skipped: no meter, no banner, no power moment. The crowd's God King and his save work as in any battle.
- **No attack of its own on a king yet.** In the God King's save the default slashes play; the loss screen shows no attack.
- **Not on the select screen**, so it has no tile framing or tint.

## Files

- `packages/app/src/dungeon/holiday/minions/`: `kit.ts` (the small drawing kit), `gingerbread-man.ts`, `little-snowman.ts`,
  `little-reindeer.ts`. Each is a `Character` with a boss battle's moments (`idle`, `entrance`, `thinking`, `move`, `capture`,
  `hurt`, `check`, `smug`, `rattled`, `defeat`, `victory`) and `spot`, for the map: it sees you.
- `packages/app/src/dungeon/holiday/lines.ts`: three lines a moment for each, how often a moment speaks, and a goodbye each.
- `packages/app/src/dungeon/holiday/kits.ts`: their boss kits, spread into `BOSS_KITS` (`characters/kits.ts`).
- The abominable snowman's map figure is its own work (PR #1504); he has no battle kit, so a match shows his icon.

## What a frame costs

Nothing new. A minion's frames are painted the first time one is read (`lazyAnim`) and kept; a match draws them through the same
`BossCharacter` every boss uses, and nothing here runs per frame. A map that shows a minion reads `idle` and `spot` once as the
dungeon opens and keeps the pictures (docs/rules/eric.md, "Keep the frame rate").

## Tests

- `packages/core/test/minions.test.ts`: in no list, never random, met by id.
- `packages/chess/test/minion-kit.test.ts`: each plays seeded battles with every boss-kit invariant and no power step.
- The roster-wide app tests cover their kits (every moment, lines' counts and widths, portraits, the bar's size, facing).
  Three leave minions out by design: the king attack's two (`boss-character`, `king-attack`) and the select's tiles (`boss-select`).

## Open

- Sounds: none yet (`sounds: {}`).
- An attack of its own on a king, if Eric wants the save to show one.
