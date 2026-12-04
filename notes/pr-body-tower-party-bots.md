# Battle Tower: friends in a solo climb, squad climbs, bots in a party, both bests on the profile

**Full lane** (stored data: new columns, bests worked out differently; the party room's rules). Brief: `notes/briefs/tower-party-bots-solo.md` (Eric, Nov 28 and Dec 4).

**What changes for players**
- A solo climb can always invite friends or open its party. The party then plays the leader's solo climb, and only the leader's climb is saved. Floors 1–10 played with others leave it solo. Any floor after 10 begun with others (friends or bots) makes the whole climb a squad climb for good, and its floors stop counting for the solo best.
- A one-time heads-up comes before others first join a solo climb past floor 10 (on Invite friends, Open your own party, Add a bot, and the leader's START onto floor 11+). It reads "Heads up: Playing with others after floor 10 turns this climb into a squad climb. It will count for your squad best instead of your solo best." Its buttons are **Invite anyway** (or **Start anyway** on START) and **Cancel**. Its **Don't show this again** box is kept on the account. It uses the game's own confirm pop-up.
- Plan lines: "Your climb goes on: floor N." (plus "Playing it together makes it a squad climb." when it turns) and, for a friend, "You're joining Ann's climb: floor N." The end screen says "Best squad: floor N" for a squad climb.
- Profiles (public and your own): "Battle Tower: best solo floor N · best squad floor M", with a dash for none. On a phone it shows as two lines; on the wide page, one. It replaces Dec 3's "· Battle Tower floor N" on the level line.
- Admins get **Add a bot** in the clerk card's first free seat (up to 3). A bot has a town bot's name and look, is always ready, counts toward the two seats START needs, votes like the Boss Battle party's bots at the floor's strength, and holds no climb. `TOWER_PARTY.botsForAll` opens it to everyone.
- A party copy's floors 1–10 together now count for the solo best (the same rule); a host's climb pays no party crates.

**Server.** New columns: `tower_runs.squad`, `tower_runs.peak` (best won, kept through going back), `users.tower_notice_off`, plus `POST /api/tower/notice`. Bests are worked out as they're read (`towerBests`: `tower_best` plus kept climbs by `squad`). `tower_best` now holds only climbs that are no longer kept, folded in as their rows are deleted. Before Dec 4, stored bests stand as they were.

**Tests.** New: server `tower-squad.test.ts` (the host's climb; the floor-10 rule; bests by kind; bots seated, ready and voting; the box; a migration on the Nov 26 schema fixture), app plan words and heads-up rule, e2e `tower-party.spec` (an admin and 2 bots climb floor 1; a friend at floor 3 leaves the climb solo; at 11 the heads-up shows until accepted, then squad; the profile line). Local: typecheck, server/app/core units (6350 passed; the one red was my untracked mock spec, now gone), and the touched e2e on both projects.

**Changed checks (old → new). None guards a rule in `docs/rules/eric.md`.**
- server tower-party.test: party floors ≤10 counted for the party best → the solo best (4 tests: party best 1/[3,1]/[2,2]/3/2/1 → solo); alone floors: [party 1, solo 2] → [0, 2]; re-formed party: party [1,1] → party [0,0], solo [24,24]; partyPlan one person → new ⇒ continues their copy (bots); "no bots" → admins' bots seat, others told why; plan keys "ua,ub" → `towerPlanKey`.
- server tower.test: exact answers gain `notice`/`squad`; download `best` [solo 2] → [] plus `bests`, runs gain `squad`/`peak`; admin jump: stored best [solo 3] → [] (the shown best follows the jump, 98).
- server account-data.test: the schema pin gains 3 columns; `d.tower.best` → [] plus `bests`. boss-marks.test: `towerBest` 17 → `towerBests {solo 12, squad 17}` (+ a kept squad climb).
- app public-profile.test: `levelLine(7, 12)` → `towerBestsLine`. app tower.test: settle result gains `squad`.
- e2e public-profile.spec: Dec 3's level-line tower floor → the Battle Tower line (two whole lines at 320); computer header card 281 → 303.6 (±3); phone page height 950 → 992.6 (±20).
- e2e tower-party.spec: the plan-line fit check gains the host lines. playwright.config: admin address for tower-party.
- Review fixes (added, none changed or removed): server tower-squad.test gains "a party copy whose party began a floor after 10 is marked squad" (the Nov 26 fixture: a copy on floor 25 with solo best 5 and party best 24 reads back solo 5, squad 24, plus the floor-11 edges) and "a squad climb that has just ended answers with the squad best, and so does its result sent again". app tower.test's 409 test gains: either 409 says which best it carries (`squad`).
- The test hook `__shopAt("keeper")` (ShopRoom.tsx): a point on the keeper → a point on the keeper that a tap finds (`elementFromPoint` is the canvas, as its "pic" branch checks), low on him first as before, else null. Used by tower-party, shop, zebra-home, birdie-home and town-street specs.

**For the director.** Mockups and stills are in `notes/briefs/assets/tower-*`. The heads-up sheet (`tower-squad-heads-up-sheet.png`) covers all 8 key sizes: the same confirm, whole and centered at each. The profile line is checked at all 8 key sizes.

**Director's fix after the first run** (`e2e/account-delete.spec.ts:67`, the data export): old `best: [{ kind: "solo", floor: 1 }]` → new `best: []`, `bests: { solo: 1, squad: 0 }`, and the run's `squad: false, peak: 1`. A live climb's best is worked out as it's read (`bests`); `best` keeps only stored rows. The export itself was already right.

**Review fixes** (`notes/review-tower-party-bots.md`):
- **Finding 1 (stored data).** The `squad` column's `then` (`SQUAD_BEFORE`) marks the party copies from before whose party began a floor after 10: `members.party` past 11, or on 11 with that floor's room under way (`fight.lobby`) or its result the last one (`last.party`). A copy that only reached 11 by winning floor 10, or climbed past 10 alone, stays solo. One it can't tell: a copy whose party went back below 11 keeps counting for the solo best (its floors now all at or below 10).
- **Finding 2.** The lobby's SOLO sign takes a result's best only when the climb isn't squad. `TowerEnd.squad` is now required, set on every answer that carries a best (the two 409s didn't say), so the end screen's "Best squad" is right on those too.
- **Finding 8.** The admin jump's doc now says its floors show as the admin's best at once (kept as is: admins only, pre-launch).
- **Finding 9.** A tap outside the START heads-up (the clerk's card and the party's own) is its Cancel, keeping a ticked "Don't show this again", as the invite heads-up's is.
- **Finding 11.** `resultAgain` passes the climb's own mark, so a retried result for an ended squad climb says the squad best.
- **Finding 12.** `WearingRows`' doc comment is back above it.
- **Findings 3, 4 and 5** have a line each in the decision note. 4, 6 (the clerk under the chat box), 7 and 10 are left alone as asked.
- **The stills.** `__shopAt("keeper")` now picks a point on the clerk that a tap finds. At the small window (900 × 700) the town chat box (500 × 340, top left) covers the clerk entirely, so no tap on him opens his card (the same pre-existing gap as the tablet across in finding 6, wider). There the sheet taps the floor in front of his counter (his `talkAt` squares), which opens it. That belongs in finding 6's follow-up.
- Checked: typecheck; server tower, tower-party, tower-party-do, tower-squad and account-data tests and the app's tower test (145 passed). Both new server tests fail without their fix. No e2e spec changed; the sheet's script drove the changed hook at all 8 sizes against a local Worker.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt8Aq4V6r7a9w9YAcG
