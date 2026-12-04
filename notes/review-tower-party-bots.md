# Review: Battle Tower squad climbs, friends in a solo climb, bots (#1242, `claude/tower-party-bots` at 250fe51b)

A fresh read-only pass in the full lane (xhigh), about an hour, on Dec 4. I read the brief, the PR body, the decision note, the area page
and the whole diff. I ran four scratch unit tests and two scratch browser checks against a local Worker (built from this head), then
deleted the tests. Nothing was pushed to the PR's branch.

**Summary:** two bugs, one about stored data (old party climbs past floor 10 count for the solo best after the migration) and one on
screen (the lobby's SOLO sign can show the squad best). The floor-10 rule is decided by the server and I found no way for a client to
avoid it. Bots are admin-only on the server. The migration, the export, the deletion and the privacy text hold. The rest are risks for
the director to decide and nits.

## Findings

### 1. Bug (stored data): party climbs from before Dec 4 that went past floor 10 together count for the SOLO best after the migration
`packages/server/src/tower.ts:84` (`squad` defaults to 0 on every row from before) with `:336` (`RUN_BEST_KIND`: anything not marked
squad counts for the solo best) and `towerBests` (`:344`, which reads every kept climb).
- Scenario: before the deploy, Ann's party copy reached floor 25 together (party best 24 stored). Her solo best was 5. After the
  migration her copy has `squad = 0`, so `towerBests` counts it for the solo best. Her profile now reads "best solo floor 24 · best squad
  floor 24". By Eric's rule it should read solo 5, squad 24.
- Confirmed with a scratch test on the Nov 26 schema fixture (`fixtures/schema-2026-11-26.json`): a `kind = 'party'` row on floor 25 with
  `members.party` 25, and `tower_best` set to solo 5 and party 24. After `ensureSchema`, `towerBests` gave `{"solo":24,"party":24}`.
- The PR's own migration test uses a party copy on floor 6, which is why it passes.
- Fix (small): give the `squad` column a `then` that marks the old party copies whose party floor began past 10. For example,
  `UPDATE tower_runs SET squad = 1 WHERE kind = 'party' AND json_valid(members) AND (json_extract(members, '$.party') > 11 OR
  (json_extract(members, '$.party') = 11 AND fight IS NOT NULL))`. Then add a copy on floor 25 to the fixture test. Pre-launch, this only
  touches Eric's and testers' accounts, but it is the stored-data case this lane exists for.

### 2. Bug (on screen): the tower lobby's "SOLO / FLOOR N" sign shows the squad best after a squad climb's floor
`packages/app/src/town/Town.tsx:860` (`if (end.best) towerBest.current = end.best;`). `end.best` is now the squad best for a squad climb
(server `soloNow`, app `settleKept`). `bestLines` (`town/shops/tower-scene.ts:13`) labels whatever it is given "SOLO".
- Scenario: Ann's climb turned squad on floor 11. She plays floor 12 alone, wins or loses, and goes down to the lobby. The sign reads
  "SOLO FLOOR 12" (her squad best) while her solo best is none. It is right again once the clerk's card is opened (`onBest(best.solo)`).
- Confirmed by reading the code: the three other writers (`Town.tsx:675`, `:878`, the clerk's `onBest`) all write `best.solo`.
- Fix: `if (end.best && !end.squad) towerBest.current = end.best;` (or re-read `best.solo`).

### 3. Risk (rewards, the director's or Eric's call): party crates and friends' unlocks are now much harder to reach
`tower.ts:978`: whenever the party isn't a run's own members climbing on and the leader has an open solo climb, the party plays the
host's climb. `:1163`: a host's climb pays no crate. `:1153`: a friend in a host's climb holds no row, so `partyFloorWrite` returns
before `unlockStmts`.
- The helper's call matches the existing reward rules. Solo climbs never paid crates, so no solo climber loses a reward they had.
- But a solo climb stays open until it ends, so almost every leader has one. A **new** party climb (party copies, the only climbs that pay
  `TOWER_PARTY.crateFloors` 25/50/75/99) now forms only when the leader has no open solo climb. In practice, friends who team up won't
  see those crates.
- Friends who beat a floor's bosses in a host's climb also get no boss unlocks for them. A party copy gave every member their unlocks
  (Nov 27).
- Confirmed by reading the code: `:1153` returns before `unlockStmts` for anyone who doesn't hold the fight's row. (My scratch test's
  floor 12 unlocked nobody, so it doesn't show the unlock gap by itself.)
- Worth a line in the decision note at least. If Eric wants party crates kept reachable, the clerk could offer the leader a choice
  ("your climb" or "a new party climb").

### 4. Risk (design, likely fine): a floor "begun" with others marks squad even if nobody else plays it
`tower.ts:1071` marks squad at START. `:1176` marks it again on the room's write, a free leave before move 2 included.
- Scenario: Ann on floor 11 starts with Bo, and Bo's connection drops before the room opens (an admitted member who never came). Ann
  plays the floor alone in the room, or leaves free. Her climb is squad for good.
- Confirmed with a scratch test: after a free leave (`moves: 0`) on floor 11 the row read `{"floor":11,"squad":1}`.
- This matches the decision note ("begun with others") and is the only form a client can't dodge. Eric's own words were "any round you
  play with people". Flag it to him if a playtest trips on it. I wouldn't change it now.

### 5. Risk (older stored bests): a solo climb open before the deploy that turns squad keeps counting for the solo best
The old `soloBest` wrote open climbs' floors into `tower_best` solo, and `towerBests` takes the higher of `tower_best` and the kept climbs.
So a climb on floor 20 at the deploy keeps "best solo floor 19" after it turns squad, against the brief's "earlier floors included".
- The PR body says it outright ("Before Dec 4, stored bests stand as they were"). It is pre-launch data only, so this is acceptable as a
  call. It should be in the decision note.

### 6. Risk (the walk at computer sizes, item 9): mostly the test harness, plus one pre-existing usability gap on a tablet across
I ran a local Worker built from this head and drove it with Playwright.
- **Computer 1024×768 and laptop 1366×768 (mouse):** a simple street walk reached the tower. On entry the clerk is clear (the element
  under his point is the room's canvas), and one tap on him opens his card. So "the street walk fails at computer sizes" is the helper's
  script at these sizes, not the game.
- **Tablet across (1024×768, touch):** the clerk's head and body sit under the town chat box's hit area (`DIV.town-chat` is under his
  point). A tap on him opens the chat ("Make a free account to chat") instead of his card. A tap on his desk (340, 430) opens his card.
  A player can reach him, but the first natural tap misses. This predates the PR (the clerk and the chat box were already there). Worth a
  small follow-up in the town lane.
- The harness's `__shopAt("keeper")` (`packages/app/src/town/shops/ShopRoom.tsx:5030`) returns a point without checking what is drawn
  over it. Its `"pic"` branch does check, with `elementFromPoint`. That is why the helper's stills couldn't reach the clerk at 1024.
  Picking a point on his box that is clear of overlays would let the heads-up stills be taken.
- **Small window 900×700:** unverified. My quick script also didn't open the tower's card from the street, and I didn't dig further.
- The heads-up stills are missing at tablet across and the computer sizes, and they can be taken. Eric's every-key-size rule isn't met by
  the PR as it stands.

### 7. Nit: bots stay after their admin leaves
`packages/server/src/squads-party.ts:498` checks who **adds** a bot. If the admin leader leaves, leadership passes to a non-admin, who can
START with the bots and can only Kick them. A client still can't add one, and it only arises from an admin's own playtest. Fine to
leave as is. Clearing a party's bots when no admin is in it would close it.

### 8. Nit: the admin's jump now shows as a best at once
`tower.ts:709` and `RUN_BEST` (`floor - 1`) contradict the doc at `:693` ("never a best"). The changed test asserts it: the shown best is
98 after a jump to 99, and `peak` keeps that through a jump back down.
- Confirmed with a scratch test: after a jump to 60, `towerBests` gave `{"solo":59,"party":0}`.
- Before the PR the same floors reached `tower_best` at the next result, so the practical change is small. But admins' profiles now
  publicly show jumped floors. Fix the doc, or leave jumped floors out of the best.

### 9. Nit: a tap outside the START heads-up drops a ticked "Don't show this again"
`packages/app/src/town/TowerDesk.tsx:288` and `:377`: the scrim's `onClick={() => setAsk(null)}` doesn't call `squadHeadsUp.no(never)`.
The invite heads-up's scrim (`:310`) does. So in the START pop-up, ticking the box and then tapping outside it doesn't keep the box.

### 10. Nit: the invite heads-up keys off the solo climb even when the party would climb a shared run
`TowerDesk.tsx:115` checks `squadHeadsUp.due(st?.runs.solo)`. If the person invited shares a party run with the host, the plan is
"continue" (`tower.ts:978` prefers it), and the solo climb isn't touched. The warning then doesn't apply. This is rare.

### 11. Nit: a retried result for a squad climb that has just ended says "Best solo"
`tower.ts:629` and `:632`: `resultAgain` calls `soloNow` without `was`. For a climb that ended (out or top), `squad` is then false and
`best` is the solo best.

### 12. Nit: a stray doc comment
`packages/app/src/components/ProfileParts.tsx:39`: `TowerBests` was put between `WearingRows`' doc comment ("One row per item…") and
`WearingRows`, so that comment now sits above `TowerBests`' own.

## The brief's checklist: what holds

- **The floor-10 rule is the server's.** `commitPartyFloor` sets `squad` at START, under the same as-read guards (`fight IS NULL`, `met`,
  `floor`). `partyFloorWrite` sets it again. The solo finish and stop refuse a party floor (`tower.ts:562`, `:652`), so a device can't
  report its own result for one. A second device's solo start is refused while the party floor is under way (`partyFloor`). Leaving,
  kicking, reconnecting or disbanding after START doesn't unmark the climb. START needs two seats: the plan key carries `min(seats, 2)`,
  and `makeTowerFloor` compares it against the people who are connected. Floors 1 to 10 shared leave it solo (`squad = floor > 10`).
- **Bests on read.** A climb marked squad moves whole at once, its earlier floors and its `peak` too. `peak` takes the best before floors
  go back: SQLite reads the old row on the right of SET, in the "continue" plan and the jump. `towerFold` runs on every path that deletes
  climbs (a new solo run, the "new" plan's party copies). Account deletion removes the rows. The sign-in merge moves rows with
  `squad`/`peak` intact. Nothing double-counts (`MAX` over both). The regressions are findings 1 and 5.
- **The migration** goes through the existing column path. `ADD COLUMN` takes `NOT NULL DEFAULT 0` or nullable. It is idempotent and
  safe on a duplicate column, and doesn't rewrite any row. The schema version moves. **The export:** the runs gain `squad`/`peak`, plus
  `bests`. `users` is exported with `SELECT *`, so `tower_notice_off` is in it. Deleting the account deletes the `users` row. **Legal.tsx**
  matches what is stored. Nothing about a friend is stored on a host's climb (`members` stays null).
- **Bots.** The server allows them only to `test` sockets (an admin, or `SQUADS_TEST`, which is set only in the e2e config, not in
  `wrangler.jsonc`). They are never in `uids`, so they get no copy, no climb and no reward. They count toward START and stay ready
  through a new plan. `TOWER_PARTY.botsForAll` is false. One thing to note for when it's switched on: one player with three bots can
  then earn party crates on a party copy (once per account per floor).
- **The heads-up** shows on Invite friends, Open your own party and Add a bot when the player leads and their solo climb is past 10 and
  still solo. It shows again on the leader's START onto 11+ (`plan.turns`). Cancel makes no party and starts nothing. The box is stored
  on the account (`POST /api/tower/notice`) and read back with `GET /api/tower`. Findings 9 and 10 are the edges.
- **Crates:** see finding 3.
- **playwright.config.ts** only adds the `tower-party` admin addresses (for `asServerAdmin`: the admin jump and the app's Add a bot
  button). Nothing in CI is weakened. Because e2e runs with `SQUADS_TEST:1`, the server's admins-only check on bots is covered only by
  the unit test (tower-party.test, "others told why").
- **The changed checks.** The changed party-best expectations follow the new rule (floors 1 to 10 shared count for the solo best; the
  party best is now the squad best). None hides a regression, with two exceptions: the migration fixture test stops short of finding 1
  (a copy on floor 6), and the admin-jump test now asserts finding 8.

## How I checked

- Scratch vitest file (deleted). R1 is finding 1: `{"solo":24,"party":24}`. R2 is finding 8: `{"solo":59,"party":0}`. R3 is finding
  3: a host's floor won with a friend wrote nothing for the friend (but floor 12 unlocks nobody). R4 is finding 4:
  `{"floor":11,"squad":1}`.
- Local Worker (`npx wrangler dev`, TEST_SWITCHES on) and a Playwright script at 1024×768 touch, 900×700, 1024×768 mouse and 1366×768.
  Element under the clerk's point at entry: `DIV.town-chat` on the tablet across; the room's canvas on the computer and the laptop. A tap
  on the clerk opened his card on the computer and laptop, not on the tablet across, where a tap on his desk did.
