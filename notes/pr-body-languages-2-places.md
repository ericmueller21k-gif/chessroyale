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
- New: a check in `hopper.test.ts` of the holds' tap text; `boss-told.test.ts` and `town-told.test.ts` hold the texts kept in English in the code to their keys. `vitest.config.ts` loads the boss words for every test.

**Tested here:** typecheck; all unit tests on dd841807 (11,283 passed, 6 skipped), and the 116 around the last fixes on 98e4d78f. On the phone: the languages guard (all nine screens), hopper and boss-smoke on 98e4d78f; the town, tower party, dungeon, Colosseum and claw on 014ef2ca (133 passed, 15 skipped); the boss battles' specs on 0003893a (195 passed, 18 skipped, 3 failed). Desktop is left to CI. The five new screens made the guard take 15 minutes on a busy machine; Chess Town is the slowest to load, so drop it first if that's too long. Targeted lane.

**The three failures**
- `hopper.spec.ts`: a real mistake here, fixed. Two texts shared one key, so the tap text of Chub & Chirp's holds said "Hold on!". It has its own key and a unit check now, and a comparison of all the old English with the new found no other lost text.
- `languages.spec.ts`: the dungeon was measured while still loading. It now waits until it's drawn.
- `boss-smoke.spec.ts`, The Stranger: his ultimate didn't come in one run. **Cause not found.** It hasn't come back: 49 later runs here, 44 on main and 4 on the old base passed, 30 each of here and main under load. 426 battles played by the rules alone all brought it two turns after the press. Nothing in `packages/chess` or `solo.ts` changes in this branch.

Stills: branch `stills/languages-2-places`, one sheet of all eight sizes for each of five screens.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsinQPy7scH6FhYwix
