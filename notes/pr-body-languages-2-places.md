# Languages: the boss battles, the Battle Tower, Chess Town, the dungeon, the Colosseum and the claw machine

Job 4 of Languages, part 2. Every button, label, banner and line of these places is now a text a translator can write: 1,334 texts in six folders of `packages/app/src/i18n/`. No translations yet. It has `claude/languages-2-base` up to a78231c03 merged in, so that branch merges first.

**What players see:** nothing new. In English every screen is as it was. The old and new builds were compared element by element at all eight key sizes: Chess Town, the boss menu, the dungeon and nine end pages (boss, raid, dungeon, tower) have the same words, and every box is within 1 px. A boss's speech bubble, which comes and goes on a timer, was up in one build and not the other on two of them. The Colosseum matched where both builds drew the same two bots.

**For the director**
- Merging with job 2 conflicts in five files: `languages.md`, `languages.spec.ts`, `lazy-game.ts` (keep both sides' lists in these three), `ColosseumPage.tsx` and `match-exit.ts`. `i18n/index.ts` is job 2's file, word for word.
- "Ginger plays e5" in the boss dock stays English: `banners.test.ts` guards one of Eric's rules by reading the word "plays" in the code. Translating it means changing that check, which needs Eric's OK.
- Job 2: a line in the boss dock such as "Your move on the X board." should go through `dockSay` (`dock-lines.ts`), which keeps its short form.
- `impact.mjs` hints the full lane, because `boss-tokens.ts` and `tower-shop.ts` in core changed. Only their sentences moved out to the app; no price, odds or reward changed.
- **Still English, for you to decide:** texts the server sends (tower and party messages, the claw's errors, the snowman's wall, the hidden room, chat refusals), core's rank, board, crate and token names, the challenges' tasks, opening names, the signs drawn in the town, and testers' tools. Bosses' and champions' speech is left for later, as asked. `BossSelect` and `BossDifficulty` are the base job's.
- Unused code found and left: `TowerScreen` in `screens/Tower.tsx`, `notWon` and `spentLine`.

**Changed checks, old to new** (no check that guards one of Eric's rules changed; `town-card.test.ts` has one added)
- `languages.spec.ts`: five screens added (Chess Town, the dungeon, a boss win, a tower floor won, a climb over); a path that already has a `?` gets `&lang=`, and a screen has 40 s to be drawn, not 5 (Chess Town's map).
- Same English, read from its new place: `claw`, `colosseum`, `alfil`, `hopper`, `smudgy-wired`, `tower-floor`, `town-bots`, `town-load-steps`, `town-shop`, `shop-room`, and `tower-party.spec.ts`. `town-looks.spec.ts` writes the sidekick's line itself.
- Checks that read source code follow the new code: `dungeon-gate`, `dungeon-santa-fight`. `dungeon-snowman`: the constant is now the sentence itself, and one check is added.
- `tower.test.ts`: `livesWords` and `ordinal` are gone with their two checks. New: the climb's lines for 1 and 3 lives, now written "You have 3 lives, and loss 4 ends it." Today's 2 lives read as before. Core's `tower-shop.test.ts` checks the wait as data; its sentences are checked in the new `tower-words.test.ts`.
- New: `boss-told.test.ts` and `town-told.test.ts` hold the texts kept in English in the code to their keys. `vitest.config.ts` loads the boss words for every test.

**Tested here:** typecheck (app, core, server, e2e); all unit tests with the base merged in (11,283 passed, 6 skipped); phone browser tests on the town commit 014ef2ca, before the boss battles moved (town, tower party, dungeon, Colosseum, claw: 133 passed, 15 skipped). The languages guard passed on the five new screens; Settings and the Handbook passed in an earlier run that then stopped at the town, whose wait was too short. The boss battles' browser tests (phone) are still running: 124 of 216, no failure so far. Desktop is left to CI. The five screens add up to about 10 minutes to the guard (measured on a busy machine); Chess Town is the slowest to load, so it's the one to drop if that's too much. Targeted lane.

Stills: branch `stills/languages-2-places`, one sheet of all eight sizes for each of five screens.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsinQPy7scH6FhYwix
