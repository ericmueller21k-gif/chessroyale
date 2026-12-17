# A tower floor's end screen plays the battle's end beat (Dec 17, 2026)

- The bug: the tower floor's end screen read only the kit's names for defeat, victory and smug, so 15 of 21 bosses stood idle after every floor.
- The fix: `overShots` (BossCharacter.tsx) picks the end beat as the battle's end screen (`ResultDuo`) does, and the floor's figure plays it.
- The call: each boss keeps his idle's place and size (docs/rules/eric.md). His end beat can reach past that box (Ginger's victory 37 px up,
  Don Dough's 39 px right), so the lineup keeps that room around its box (`lineupRoom`), the way `ResultDuo` keeps it with `resultFigures`.
- Guard: `packages/app/test/boss-character.test.ts`.
