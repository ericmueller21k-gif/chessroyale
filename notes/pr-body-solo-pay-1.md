## Solo pays little (PR 1 of the solo-pay design)

**Lane: full** (coins, tokens, level rewards); label `full-e2e`. Design `notes/design-solo-pay-server-bosses.md` section 3 with the director's calls; reasoning in `docs/decisions/2026-12-03-solo-pays-little.md`; accounts, payments, shop and bosses pages updated.

### What changed
- **`SOLO_PAY`** (settings.ts): `{ coinsPerDay: 0, tokensPerDay: 0, levelsWait: true, waitingPerGame: 2 }`. It covers every result the device reports (`POST /api/results`: Solo, a Solo raid, Boss alone, a boss in his home, a solo tower floor), a Boss Battle party's room, and a boss raid whose seats were all one account's (`soloPayRoom`).
- Those games keep XP (its solo caps), the daily reward, quests and the Welcome count. They pay no play coins (so no boost minutes) and no boss token, and the levels they reach wait.
- Every game that earns coins pays the levels it reached and 2 of those waiting, lowest first; a replay of its grant pays nothing more.
- `satisfies 0` in core's play-coins.ts and the server's boss-tokens.ts fails the typecheck on any other coins or tokens number.

### Since the review (SHIP; `review/solo-pay-1`)
- **S1:** a raid seat that left before move 1 (`early`) no longer counts as a second person, as in `ranked()`. One that leaves after move 1 still does (it looks like an honest checker who dropped): written in the note.
- **S2:** waiting levels are capped at 2 a game beside the game's own (`SOLO_PAY.waitingPerGame`, the review's first shape). Before, 12 device days then one room game paid 20 crates, 20 keys and 2 boss crate picks; now 2 and 2, the rest 2 a game. 2 is about a device day's 1.65, so one online game a day keeps an honest player even. It caps any level owed from before, so a test switch's jump pays 2 a game too.
- **N1:** when more wait than the next game pays, the card says "within your next N games that earn coins" (`LevelsWaiting.games`).
- **N4:** the Handbook says "Most games that earn XP also earn coins"; the internal handbook lists the new no-coin games. **N2** is in the note for PR 3. **N3** left: no room-game e2e counts real XP yet, and unit tests cover room coins.
- main merged in.
- **CI's red fair play e2e** (ranked 1 v 1, desktop: the judge answered "Not found") wasn't this PR's: the spec read the account id with its own `/api/me` right after `goto`, beside the app's first one, so two guests were made, and when the app's answer landed last the page went on as the other (CI's trace). Main has the same race: forced locally, main fails the same way. The spec now reads it with `pageAccountId` (helpers.ts, now exported), which waits for the page's own session.

### What players see
- Coin strip: "Games on your device don't earn coins.", "Boss battles with friends don't earn coins.", "Boss raids on your own don't earn coins."
- Reward card for a level one of these games reached: "Level 8!" and "The crate and key from leveling up come with your next game that earns coins.", or "…come within your next 5 games that earn coins." when more wait. "Already in your inventory." only when something went in.
- Handbook, XP: "**Most games that earn XP also earn coins,** up to 300 a day, with a bonus for wins."; games against bots, alone or only with friends "earn XP and your daily crate, but no coins or boss tokens"; "A level you reach in one of these games gives its rewards in a later game that earns coins. Each game that earns coins gives the rewards of up to 2 of these levels." Crates: "Boss battles that earn coins can also give you boss tokens."

### Changed checks, old → new (none guards a rule in `docs/rules/eric.md`)
- `rewards.test.ts`: a replayed solo game's coins > 0 → 0. Six tests that jumped XP and expected one game to pay every level below now start a level lower or play the rest (same totals, 2 a game).
- `boss-tokens.test.ts`: a counted solo battle's token → null. `ledger-do.test.ts`: Ann alone → Bo joins and resigns once move 1 is being picked.
- `xp.test.ts`: the counted game's levels 2 to 14 → 2 and 4. `coin-boost.test.ts`: the Crate Bonus's levels 4 to 12 in one game → over two (the same 5 doubled, the 6th plain).
- e2e `fairplay.spec.ts`: `myId` → helpers.ts `pageAccountId` (only how the account id is read; no check changed).
- e2e: `xp.spec.ts` coins 22 → 0 (the strip shown through `showSoloCoins`), `perf.spec.ts` the same stand-in; `xp-rewards.spec.ts` the level-up card's crate and key → the waiting line, the 20th level's paid pick → "within your next 5 games" and a pick put in the database; `shop.spec.ts` a solo token → none.
- New: the money review's probe 1, levels wait (party, lone raid, 20th level), the review's S2 measure and N1 probe, `soloPayRoom`'s kinds with an early seat, a raid of one played out, core's lines, the Handbook's XP lines.

### Results
- Typecheck passes; unit tests of core, server and app: 6,034 passed.
- `fairplay.spec.ts` ranked 1 v 1: desktop 5 of 5 passed, each in a fresh server (phone skips it by design); forced to CI's order, it passes now and failed before, on main too. Server unit tests 2,156 passed.
- e2e locally: `xp-rewards.spec.ts`'s two changed tests, phone and desktop, 4 passed (stills checked: the longer card line fits). The first round's xp, quests, shop, perf, tower-party and boss-party runs passed. CI runs the full suite.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvh1aA4mYrrE7DdmHj
