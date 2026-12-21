# Review: PR #1591, Santa as a playable boss (Dec 21)

Independent reviewer, read-only, effort xhigh. Head `019f24b2` (branch `claude/santa-playable`, diffed against `origin/main`). Brief:
`notes/briefs/review-santa-playable.md`.

**Verdict: MERGE after S1** (or with S1 as a quick follow-up; it's a screen fix, no stored data). No blocker. The unlock write, the
backfill and every online pick hold. One Should (a "beaten" ribbon on his still-locked card) and nine Nits.

## How I checked
- Read the whole diff (37 files) and the code around it: `santa-match.ts` (settleWin, releaseHold, voidHold, holdReason), `lobby-do.ts`
  (santaWin, refereedWin, the result writer), `locker.ts` (grantClausCrate, clausCrateWon), `ledger.ts` (opKeys, opStatements, applyOp,
  eraseMoves), `accounts.ts` (AFTER_COLUMNS, schemaRun and its fallbacks), `tower.ts` (boss_unlocks, towerUnlocks, pendingFarewells,
  towerDownload, towerDeletes), `account-data.ts`, `index.ts` (/api/lobby, /api/dungeon/santa, the admin routes), `lobby-options.ts`,
  `boss-party.ts`, `squads-do.ts` makeBattle, `squads-party.ts` (leader-only boss), `test-ladder.ts` asker, core `boss.ts` (isPlayable,
  unlockReady, canPick, chooseBoss), core `tower.ts` (towerPool, floorUnlocks), `boss-tokens.ts` (dropBosses), `boss-powers.ts`
  (prepareTurn, powerTurn), `runner.ts` (power turns, the Hush), `boss-timing.ts`, app `BossPowers.tsx` (momentsOf), `BossSelect.tsx`,
  `Home.tsx` (chosenBoss, aloneBosses), `unlocks.ts`, `App.tsx` (the dungeon's onFight), `Settings.tsx`, `boss-marks.ts`, `Legal.tsx`.
- Ran the touched unit tests: server `santa-unlock`, `santa-match`, `accounts-audit`, `schema-fast`; core `minions`; chess `stranger`
  (6 files, 161 tests); app `dungeon-santa`, `boss-select`, `santa-sleigh`, `boss-sounds-own`, `power-tips`, `handbook` (6 files, 107
  tests). All pass.
- `EXPLAIN QUERY PLAN` of `SANTA_UNLOCK_BACKFILL` on SQLite with the real tables: `SEARCH l USING INDEX sqlite_autoindex_ledger_1
  (op_id>? AND op_id<?)`, then `SEARCH a USING INDEX sqlite_autoindex_ledger_accounts_2 (account=?)`. A range on the ledger's key, no scan.
- Printed the players' Handbook line: "**Santa**: his nice pawn is safe until you take his naughty pawn · Sleigh Ride. Beat him in the
  Holiday Dungeon to unlock him." Looked at the locked select's key-size sheet (`stills/santa-playable`): START greyed, the line under it, in
  all eight sizes.

## Item by item (the brief's list)

1. **The unlock write: correct.** `unlockWith` runs only where the account has the crate: the clean branch after `k.grant` (granted, or
   "had"), the held branch's `k.won` early return ("had"), and `releaseHold`. Never on a new hold, a voided hold (`voidHold` doesn't call
   it), an admin-tested win (`refereedWin` returns false on `overrides.tested`), an unvouched match, or the dungeon's device fallback (no
   settle at all). `ON CONFLICT (user_id, boss) DO NOTHING` on the table's primary key makes replays and concurrent settles one row, `at`
   being the first write's. A failed unlock throws after the grant, and the retry finds the grant's replay (`source_id === matchId`) and
   writes it then; `releaseHold` the same on the admin's retry. Only `refereedParty` sets `referee: true`, so a Boss Battle raid or
   party against Santa never settles a crate. The one gap is a deletion race (N1).
2. **The backfill: correct.** `claus-crate:` up to `claus-crate;` takes exactly `opKeys.clausCrate`'s ops (no other op key starts with
   it; the admins' series-crate grants use `grant:<acct>:<req>`), `leg = 0`, joined to `ledger_accounts`, which `eraseMoves` deletes, so a
   deleted account unlocks nothing. Released holds are in it (the same op); held and voided wins aren't. `INSERT OR IGNORE`, so a re-run
   is harmless. It runs only when the schema's fingerprint changes, after the tables exist (first batch), and it still runs after the
   "duplicate column" fallback (`await sql.batch(last)`). See N2 and N3 for two small consequences.
3. **Who can pick him: correct.** `isPlayable` still leaves him out (`!b.unlock && !b.dungeon`), so random picks, `menuBosses`,
   `dropBosses`/`tokenBosses`, the town's challenge, the dice and the tower's deal (`towerPool` adds only `bossFloors` owners) never meet him.
   `/api/lobby` (any mode) reads the creator's `towerUnlocks` from the database whenever the picked boss has `unlock`. A crafted
   `?boss=santa` from an account without the row gets a random boss. A party's boss is leader-only (`squads-party.ts:468`) and is checked
   against the leader at START (`squads-do.ts:818`). That's the Stranger's recorded rule (2026-11-27-stranger-unlock-win.md: "a Boss Battle
   party meets him on the leader's unlock"). A Promote to a leader without him gives a random boss. There's no raid vote. A rejoin keeps the
   lobby's `bossId`. Guests: the refereed match needs sign-in (`SIGN_IN_FOR_SANTA`), the guest gate refuses `/api/tower`, and his card shows
   `GUEST_LINES.boss`. Solo is the device's word, as for the Stranger. The kill switch `boss:santa` rests him in Boss Battle too.
4. **The dungeon's own fight is unchanged** in its rules and prize: `santaMatchSettings`, the Claus Crate, `santaWin`/`refereedWin` and the
   maze's onFight (App.tsx) are untouched. What it gains: his toll and slump (now audible in the dungeon too, as intended), and the `hats`
   event at turn 1. That event changes nothing that matters. Fair play's power turns come from `rules.powerTurn`, not from events, so
   `powerSkips` and the crate's holds are the same. It's a 0 ms moment with no banner, kit, dock or view. Babur, Puddles and Folio have 0 ms
   moments already. The Hush compares loud and quiet runs that both include it, and that's tower-only anyway.
5. **The admin switch: correct.** `asker` is the test ladder's (admin session within `ADMIN.sessionHours`, stale → 401, anyone else
   "Not found"), the Origin check covers its POST (accounts-audit), it writes or deletes only the admin's own `boss_unlocks` row and never
   touches the crate, holds or `clausCrateWon` (so the winter boards and the profile's `beatSanta` don't move). Settings shows it only
   under `profile?.admin`.
6. **Account data:** the row is in `boss_unlocks`, which the tower's part already downloads (`tower.unlocked`) and deletes
   (`towerDeletes`). Two wording gaps: N5.

## Findings

### Blocker
None.

### Should

**S1. His card can say "Beaten" while it's locked.** `packages/app/src/components/BossSelect.tsx:355` (the platform's ribbon,
`ribbonAt(value, difficulty)`), `:256` (each tile's title, `markLabel(id)`); `packages/app/src/unlocks.ts:146`;
`packages/server/src/boss-marks.ts:41`.
- *Scenario:* a player wins Santa's dungeon match, but the win is held for a person's look, or the hold is voided, or the match ran on
  the device because the server couldn't referee it. Each of these writes a boss result (`mode = 'boss'`, `team_won = 1`,
  `boss_id = 'santa'`), and `bossMarks` turns that into a "beaten" mark with no difficulty. `ribbonAt` treats no difficulty as every
  difficulty. So in Boss Battle his card is dark and START is greyed under "Beat him in the Holiday Dungeon", but tapping him shows the
  green ribbon on his platform, and his tile's title says "Beaten". The player did beat him, so the line reads as wrong. This doesn't
  happen for the Stranger: winning his floor always unlocks him.
- *Fix:* no ribbon or mark on a locked card: `{!lockedIds.has(value) && ribbonAt(value, difficulty) && <BossRibbon />}`, and no
  `markLabel` in a locked tile's title. Optional: while his prize is `held` (GET `/api/dungeon/santa`), the line says the win is being
  checked rather than "Beat him in the Holiday Dungeon". One check in `e2e/boss-select.spec.ts`'s new Santa test: insert a won
  `results` row for santa without the unlock, and expect no ribbon.

### Nit

**N1. A deleted account can be left with a `boss_unlocks` row.** `packages/server/src/santa-match.ts:164`, `packages/server/src/tower.ts:268`.
If the account is deleted between settleWin's `SELECT 1 FROM users` and the grant, `grantClausCrate` answers `{granted: false}` (no
ledger id), and `unlockWith` still inserts a row naming the deleted id. The settle's own comment promises "gone: nothing is written about
it". The window is tiny. The hold insert has the same race already, so this isn't new in kind. *Fix:* `unlockBoss` as
`INSERT INTO boss_unlocks (user_id, boss, at) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) ON CONFLICT (user_id, boss) DO NOTHING`.

**N2. The admin's "off" doesn't last for an admin who has the crate.** `packages/server/src/santa-unlock.ts:29`, `santa-schema.ts:42`. The
next schema change's backfill writes his row again, and so does that admin's next Santa win ("had"). It's fine for testing, but the
switch's line ("off locks him again") will surprise someone once. *Fix:* say so in santa-match.md's admin line. Changing the backfill for it
isn't worth the code.

**N3. A crate granted during the rollout can miss its unlock for a while.** If an old-code lobby object grants a crate after the new
version's first request ran the backfill, that account gets Santa only at the next schema change (the backfill runs again) or its next
Santa win. It fixes itself. *Fix:* one line in santa-match.md, so nobody chases it.

**N4. Comments that now contradict the code.** `packages/core/src/boss.ts:171` says "every list players pick from is built on
[isPlayable]", and the `dungeonOnly` doc near `:385` says "No list players pick from … has one". `docs/areas/dungeon-santa.md:15` says
"no menu". Santa is now on the Boss Battle picker (`unlockBosses`). *Fix:* "… except the Boss Battle picker's cards for a boss marked
`unlock` (Santa)".

**N5. Privacy and download wording.** `packages/app/src/screens/Legal.tsx:223` lists "the bosses you've unlocked" under **The Battle
Tower**, and the download carries Santa's row in `tower.unlocked` (the comment at `account-data.ts:197` says "the bosses you unlocked by
beating them there"). His is unlocked in the Holiday Dungeon. *Fix:* "the bosses you've unlocked (in the tower, or Santa in the Holiday
Dungeon)", and the same in the comment. Pre-existing and out of scope: the privacy policy has no line for the Holiday Dungeon's data at
all (Santa's and the Snowman's matches, the Claus Crate and golden present holds), though the download and delete cover them. That's a
legal call for a later PR.

**N6. The admins' fair-play page doesn't mention the unlock.** `packages/server/src/admin.ts:802` and `:1038`. "Grant the Claus Crate"
now also unlocks Santa, and the note says only "Claus Crate granted." *Fix:* "Claus Crate granted; Santa unlocked in Boss Battle."

**N7. Nothing tells the player he's unlocked.** The Stranger gets the one-time "The Stranger is now available in Boss Battle" notice
(`unlocks.ts` showUnlockNotice, after his farewell). Santa gets nothing, so a player finds out only by opening Boss Battle. The decision
note rules out a town intro, which is a different thing. *Fix (product call):* `showUnlockNotice("santa")` once, after the dungeon's
winning end card, when the prize answer is `granted`.

**N8. The online picks aren't tested for him.** The Stranger's have explicit server checks (`packages/server/test/tower-party-do.test.ts:354`
to `:362`: `lobbyOptions` and `bossPartyOverrides` with and without his unlock). Santa's rely on the shared `canPick` (unit-tested in
`minions.test.ts`), and no test plays him online (a raid or party, where his ride is the host device's step, `bosses/santa.ts` `steps`).
*Fix:* the same two `lobbyOptions` and `bossPartyOverrides` lines for `"santa"`.

**N9. `areas.json`:** `packages/server/src/santa-unlock.ts` sits in the shared-foundation list (`e2e/areas.json:104`), so any later PR
touching only that file runs every spec. It could map to `boss-select.spec.ts` and the Santa specs. A small thing.

## Copy
The new lines read well and follow docs/rules/writing.md: "Beat him in the Holiday Dungeon" (the Stranger's style, no period), Settings'
"Santa is in Boss Battle for your account, as if you had beaten him in the Holiday Dungeon. It never gives you the Claus Crate.", and
"Santa is unlocked in Boss Battle." / "Santa is locked again." His four select lines are his own and work outside a match.

## Changed checks
None of the PR's changed tests guards a rule in docs/rules/eric.md (checked against every "Guard:" there). The PR body's list of changed
checks matches the diff.
