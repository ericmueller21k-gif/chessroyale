## Solo pays little (PR 1 of the solo-pay design)

**Lane: full** (coins, tokens, level rewards). **Label: `full-e2e`.** Branch `claude/solo-pay-server-bosses-1`, from main at `0a3ca68d`.

Eric chose option 2 on Dec 3 (the money review's issue 1, "a made-up legal game pays like a real one"). This builds section 3 of
`notes/design-solo-pay-server-bosses.md` with the director's two calls on its section 14. The call-by-call reasoning is in
`docs/decisions/2026-12-03-solo-pays-little.md`. `docs/areas/accounts.md`, `payments.md` (issue 1 closed), `shop.md` and `bosses.md` are
updated to match.

### What changed

- **`SOLO_PAY`** in settings.ts: `{ coinsPerDay: 0, tokensPerDay: 0, levelsWait: true }`.
- **Which games it covers** (`XpGame.soloPay`, core's `SoloPay`):
  - `device`: every result `POST /api/results` takes. That is Solo, a Solo raid, Boss alone, a boss challenged in his home, and a
    Battle Tower floor played alone. The tower floor stays here until PR 4 moves it into a room, because its `tower: true` is the
    device's word too.
  - `party`: a Boss Battle party's room.
  - `alone`: a boss raid whose seats were all one account's, counting everyone who sat in it.
  - The last two are picked by lobby-do.ts `soloPayRoom`, which goes by the room's kind and never by `unvouched` in general. A room that
    lost its checker to a blip keeps today's rule. Tower party floors and the Hidden Boss's room aren't included, because PR 3 has our
    server play their bosses.
- **What those games pay:** XP (with its solo caps), the daily reward, quests and the Welcome count all stay as they are.
  - **No play coins.** The grant's coins come back as `none` with the kind, so the coin boost spends no minutes on them.
  - **No boss token.** The solo finish still counts the battle (the town chat's line uses it) but answers `token: null`. The room skips
    `countBossBattle` for these rooms.
  - **Level rewards wait.** `payLevels` isn't called, so the levels stay owed and the next game that earns coins pays them, at most 20
    in one game, as now. The grant names the paying levels this game reached in `XpRewards.wait` (`waitingLevels`), which is stored with
    the result, so a party room's result screen gets it too.
- **Only 0 is built** for the two numbers. `satisfies 0` in core's play-coins.ts and the server's boss-tokens.ts fails the typecheck
  on any other number until the per-day guard it needs is written.

### What players see

- **The coin strip** (each line is 44 characters or fewer, like the others): "Games on your device don't earn coins.", "Boss battles with
  friends don't earn coins.", "Boss raids on your own don't earn coins."
- **The reward card** for a level that one of these games reached: titled "Level 8!" with "The crate and key from leveling up come
  with your next game that earns coins." (or "crate, key and boss crate" on a 20th level). "Already in your inventory." shows only when
  something actually went in.
  - The design's wording was "…your next online game or Battle Tower floor". I changed it because a Boss Battle party is online but
    doesn't pay these, and solo tower floors don't pay them until PR 4. Every game that earns coins does pay owed levels, so this line
    always holds.
- **The Handbook:**
  - XP section: "Games against bots, boss battles you fight alone and Battle Tower floors you climb alone earn XP and your daily crate,
    but no coins or boss tokens. The same goes for boss battles with only your friends and boss raids nobody else joins." and "A level
    you reach in one of these games gives its rewards in your next game that earns coins."
  - Crates section: "Boss battles that earn coins can also give you boss tokens."
  - The Handbook test allows the word "device" only for cheating, so these lines don't say "on your device".
- The internal handbook's matching lines are regenerated.

### Not changed

Ranked, 50 v 50, Squads, online raids with other people, tower party floors and the Hidden Boss's room pay as they do today. A
one-person 50 v 50 against bots in a room isn't covered either: it keeps today's rule, where a game resting on one device's word pays
solo-capped XP and minutes-only coins.

### A limit worth knowing

One room game pays up to 20 owed levels. So "levels wait" only means a farmer also has to play a real game now and then. How many
levels a device day can reach is still set by the solo XP caps (about 3.3 levels a day).

### Tests

Run: the typecheck, the core, app and server unit tests (all pass), and the touched e2e specs (results at the end).

Changed checks, old → new (none guards a rule in `docs/rules/eric.md`):
- `server/test/rewards.test.ts`, "a game the server's replay takes…": coins > 0 → coins 0.
- `server/test/boss-tokens.test.ts`, the solo clock test: the counted battle's token was the window's first and not null → now null,
  with nothing in the drops table or the inventory.
- `server/test/ledger-do.test.ts`, the online drop key test: the raid had Ann alone → Bo now joins and resigns at the start, since a
  raid of one drops nothing now. Its drop counts are Ann's.
- `e2e/xp.spec.ts`:
  - The level-up game: the account's coins 22 → 0, and the strip says "Games on your device don't earn coins."
  - The coin strip test: the grant is shown as 22 coins through the new `showSoloCoins` helper (the server's real answer with coins put
    in), and the account's coins 22 → 0. Its look, count, sounds and gaps are checked as before.
- `e2e/perf.spec.ts` (`@perf`, not run in CI): the same stand-in, so the strip's frames are still measured.
- `e2e/xp-rewards.spec.ts`:
  - The level-up test: the card's crate and key, then opening a crate with that key → the card's waiting line, and the daily's crate
    locked with no key and refused.
  - The 20th-level test: "+10 Winter Crates · +10 crate keys" and a pick paid at once → the waiting line, then a pick given in the local
    database for the Crates tab's choice. Paying it at a room game is covered by unit tests.
- `e2e/shop.spec.ts`, the solo token box: a token dropped and found in the inventory → the server's answer has no token (asserted),
  the box is checked with one put in, and the inventory holds none.

New:
- **The money review's probe 1, now passing** (`rewards.test.ts`): a script posts the tests' own game all day, with boss starts and
  finishes. It gets XP and the daily crate, but no coins, token, level crate, key, Crate Bonus or boost minutes. Each paying level is
  reported as waiting exactly once, and a room game then pays them once.
- **Levels wait** (`rewards.test.ts`): paid at the next room game, once. Covers a party's game, a lone raid's game, and a 20th level's
  boss crate.
- **`soloPayRoom`'s kinds** (`server/test/xp.test.ts`).
- **A raid of one played to its end** (`match-end-save.test.ts`): XP, no coins, no drop, and its level waiting. A raid of two pays as
  before.
- **Core** (`play-coins.test.ts`, `xp.test.ts`): the reasons and their lines, the stored `wait`, and `waitLine`'s words.

e2e (the whole suite runs on this PR: lobby-do.ts is a shared foundation). Run locally (this container's Chromium; an untracked config
pointing at it, nothing committed):
- Phone: `xp.spec.ts`, `xp-rewards.spec.ts` and `quests.spec.ts`, 24 passed.
- Phone: `shop.spec.ts` "boss tokens: a counted…" and `perf.spec.ts` "the end screen on a slow phone" (the strip's frames), 2 passed.
- Both projects: `tower-party.spec.ts` (a room's level-up card still pays), `boss-party.spec.ts` and `xp-rewards.spec.ts`, 12 passed and
  1 skipped (phone-only).

Unit tests: core and app 3,868 passed; server 2,130 passed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsvYaQEE6ZNXPHr26q
