**Verdict: merge.** The fixes for findings 1, 2, 8, 9, 11 and 12 hold, and they add no new bug. Two small text fixes can go in with the merge or right after it (N1 and N2 below).

# Delta review: Battle Tower squad climbs (#1242), the review fixes `6aac84d6e..cf3796bec`

A fresh read-only pass in the full lane (xhigh) on Dec 4. I read `git diff 6aac84d6e cf3796bec` (10 files, 144 lines) against
`notes/review-tower-party-bots.md`, read main's `tower.ts` (the merge base, `6c06c268`) to see how the old party copies were written, ran
one scratch migration test (deleted afterward), and took each fix out to see its new test fail. Nothing was pushed to the PR's branch.
The PR's branch is based on main's tip, so it merges as it is.

## The claimed fixes

### Finding 1 (stored data): fixed and proven
`packages/server/src/tower.ts:87` (`SQUAD_BEFORE`) and `:106` (the `then` on the `squad` column).
- **When it runs.** `schemaRun` (`accounts.ts:525`) puts a column's `then` in the same batch as its `ALTER TABLE`, and a D1 batch is one
  transaction. If another instance added the column first, the fallback's per-column batch fails on "duplicate column" and is rolled back
  whole, so the `then` runs exactly once, with the column, on whichever instance added it. Once the column exists, the `then` never runs
  again, even if the version row is dropped. I checked this in the scratch test.
- **Safe to re-run anyway.** The statement only ever sets `squad = 1`, so running it twice changes nothing (checked). On rows the new code
  writes, it is also a no-op: a party copy whose party floor is past 11, or on 11 with its room under way or played, was already marked
  squad by that floor's START.
- **Solo rows.** `WHERE kind = 'party'` leaves them alone. A solo row at floor 25 with a party-like `members`, and one with a room's
  `fight` and `last`, both stayed 0.
- **Malformed JSON.** Each `json_extract` sits inside a `CASE WHEN json_valid(...)` over the same column, and SQLite evaluates a CASE
  lazily. A row whose `members`, `fight` or `last` is `"x"`, empty or NULL is left alone or judged on its valid columns, and nothing
  throws. That matters: a throw here would roll back the whole schema batch, and every request would fail until it was fixed.
- **The semantics match main's writes.** On main, a START's commit sets `members.party` to the floor begun. The room's write sets it to
  the floor after (a win, or a loss or draw with a life spent, since `finishFloor` deals the next floor either way), or leaves it on the
  floor (a free leave, or out). Floors played alone never move it, and the "continue" plan only lowers it to the lowest copy's. So a
  party floor past 11 means floor 11 or higher was begun together. On exactly 11, the statement asks whether the START is under way
  (`fight.lobby`) or whether the room's own result is for floor 11 (`last.party` and `last.floor = 11`). I ran these edges, and all came
  out as intended:

  | Old copy | Marked |
  | --- | --- |
  | party 11, `fight` `"x"`, `last` the room's floor 11 (left free) | 1 |
  | party 11, `fight` and `last` both `"x"` | 0, no error |
  | party 11 after losing floor 10 with a life spent (the room's `last` is floor 10) | 0 |
  | out on floor 11 with the party | 1 |
  | top (floor 99) with the party | 1 |
  | no `party` key, floor 12 (its floor stands for it) | 1 |
  | party 10, its START under way | 0 |
  | party 11, `fight.lobby` null | 0 |
  | solo rows, whatever their `members`, `fight` or `last` | 0 |

- **The fixture test proves the floor-25 case.** `packages/server/test/tower-squad.test.ts`, "on a copy of the schema as it was
  before…": Bo's copy on floor 25 is marked squad, and `towerBests` gives `{solo: 5, party: 24}`, which is the first review's scenario.
  With the `then` taken out, the test fails (`bo` reads `squad: 0`).
- What the stored data can't tell is in N3 below. It changes nothing a profile shows today.

### Finding 2 (the lobby's SOLO sign): fixed
`packages/app/src/town/Town.tsx:861` takes a result's best only when `!end.squad`. `TowerEnd.squad` is now required, and every return in
`settleKept` sets it (`packages/app/src/tower.ts:498`, `:512`, `:517`, `:521`, `:529` and `:532`). The sign is also refreshed with
`best.solo` on every elevator ride (`:675`) and after every party floor (`:879`). A climb only turns squad through a party floor, so by
the time a squad climb's solo result arrives, the sign already holds the solo best as it was worked out after the turn. The new app test
covers both 409 shapes and a plain solo answer. The one-line Town change has no test of its own, which is fine for its size.

### Finding 8 (the admin jump's doc): fixed as a doc
`tower.ts:716` now says the jumped floors show as the admin's best at once. That is the director's call the first review offered. One
consequence to know: Eric's public profile can show a jumped floor. It is admins only and pre-launch.

### Finding 9 (a tap outside the START heads-up): fixed
`packages/app/src/town/TowerDesk.tsx:292` and `:388`. The scrim now calls `squadHeadsUp.no(never)` when the open ask is the heads-up.
`Confirm` (`components/MatchMenu.tsx:78`) stops its own clicks from reaching the scrim, so Cancel and Start anyway don't also run the
scrim's handler. The other asks (start over, kick, a plain Ready or Start) are unchanged.

### Finding 11 (a retried result says "Best solo"): fixed
`tower.ts:655` passes the row's own `squad` to `soloNow`. When the climb is still open, `soloNow` reads the open climb, which is the
same row. The new test ("a squad climb that has just ended…") fails without the fix.

### Finding 12 (the stray doc comment): fixed
`packages/app/src/components/ProfileParts.tsx:56`.

## The harness change (`__shopAt("keeper")`, `packages/app/src/town/shops/ShopRoom.tsx:5032`)

It weakens no test, and no guard test changed. The loop's first candidate (0.7 down, the middle across) is the old point. So wherever
the old point was clear, the hook returns exactly the point it always did. It differs only where the old point was under the chat box, a
card or the buttons, and a tap there could never have opened the card. Where the keeper is covered entirely it now says null, which every
caller treats as a failure (each does `expect.poll(...).not.toBeNull()` and then expects the card). No e2e spec changed, and
`docs/rules/eric.md` has no guard on this hook. It is the same check the `"pic"` branch already makes.

## Notes (none blocks the merge)

### N1 (doc nit): the decision note says Eric "is being asked" about finding 3, and he has answered
`docs/decisions/2026-12-04-tower-squad-climbs.md:12`. Eric answered at about 14:25 on Dec 4 ("simply count the number of floors
climbed…"), and `notes/briefs/tower-friend-floors.md` is queued as the next job. Suggested fix: change the line's last sentence to say
that Eric wants friends rewarded for each floor they win in a host's climb, and that the next PR does it. This can go in the
follow-up's first commit if the director would rather not touch #1242 again.

### N2 (PR body): the body on GitHub is the old one
GitHub's body still says the heads-up sheet covers only phones and the tablet. The updated text in `notes/pr-body-tower-party-bots.md`
(notes commit `b25c382e`) says it covers all 8 key sizes, which matches `notes/briefs/assets/tower-squad-heads-up-sheet.png`. I looked
at that sheet, and the confirm is whole at each size. Apply the notes' body before merging.

### N3 (stored data the migration can't read): two old shapes stay solo
- **Scenario A:** before the deploy, a party began floor 11, and its room went away without a result. On main, `settleStale` only
  clears `fight`, so the copy reads as party 11 with the room's last result on floor 10.
- **Scenario B:** a party began floor 11 and everyone left free. The member then played floor 11 alone, and the alone result replaced
  the room's `last`.
- In both cases the copy is marked solo, while the new rule would call it squad. Nothing a profile shows changes from what was stored,
  because on main the floors those copies won alone already went to the solo best. Only floors won on those copies from now on count as
  solo. This is pre-launch tester data, and the statement already notes the similar case of a copy whose party went back below 11. It's
  fine as it is. A line in `SQUAD_BEFORE`'s comment would make it complete.

### N4 (follow-up in the town lane): the chat box covers the tower clerk
The harness now reaches past the chat box. So no test will flag that at tablet across the town chat box covers the clerk's head and
chest. The helper's note in the PR body adds that at the small window (900 × 700) it covers him entirely, and only a tap on the floor in
front of his counter opens his card. This was there before the PR. It breaks Eric's "nothing covered" rule, so it should stay queued as a
follow-up in the town lane.

## The leftovers: fine to merge with

- **3 (friends' crates and unlocks in a host's climb):** Eric has answered, and `tower-friend-floors` is the next job. Until it lands,
  friends in a host's climb get no unlocks or party crates. Only testers are affected before launch. N1 covers the note's wording.
- **4 (a floor begun with others marks squad even if they drop):** this matches the decision note and Eric's words. It is the one moment
  a player can't dodge.
- **5 (bests stored before Dec 4 stand):** this is written in the decision note now, and it only affects pre-launch data.
- **6 (stills and the walk at computer sizes):** the harness is fixed, and the sheet covers all 8 sizes. What remains is N4, which was
  there before the PR.
- **7 (bots stay after their admin leaves):** this only happens in an admin's own playtest, and no client can add a bot.
- **10 (the invite heads-up keys off the solo climb):** this is rare, and when it happens it warns when it didn't need to. It never
  stays quiet when the warning applies.

## How I checked

- A scratch vitest file on the Nov 26 schema fixture (deleted): 15 old rows covering the edges in the table above; `ensureSchema` run a
  second time under a new key with the version row dropped (the `then` did not run again); the column dropped and the schema run again
  (the same marks); and the statement run twice by hand (no change).
- The `then` taken out: the PR's finding-1 test fails. `row.squad === 1` taken out of `resultAgain`: the finding-11 test fails. Both
  files were restored afterward.
- `npx vitest run packages/server/test/tower-squad.test.ts packages/app/test/tower.test.ts`: 35 passed at `cf3796be`. CI on `cf3796be`
  was green on the full suite (the brief).
