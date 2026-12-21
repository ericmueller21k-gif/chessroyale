# Review: #1602, the dungeon save's follow-ups (Dec 21)

A fresh read-only pass (Opus, xhigh) over `origin/main...abf34150` (9 files). Nothing was pushed to the PR's branch.

**Summary: 0 Blockers, 1 Should (not new, the same on main), 4 Nits.** The PR does what it says. `took` stops everything `grew` and `left` stopped, and it
closes the two-tab case at its cause. Nothing here needs to hold the merge.

My own random orders were written apart from the PR's: the real sender on every tab, the server's own `saveDungeonRun`, lost answers, saves landing late,
offline spells, reloads, Back, clocks up to an hour apart. 5,000 orders a row, the same seeds for both versions:

| Row | What went wrong | main | head |
|---|---|---|---|
| One phone | its last-played run lost for good / the tab went silent | 23 / 3 | 0 / 0 |
| Two tabs, no other device | the same / the same | 41 / 60 | 0 / 0 |
| Two tabs, no other device | a slow tab's answer wrote over newer play on the device (Nit 1) | 92 | 5 |
| One tab on each of two devices | the other's play replaced | 0 | 0 |
| Two tabs and another device | the other's play replaced | 119 | 0 |
| Two tabs on each of two devices | the other's play replaced | 183 | 0 |
| Two tabs and another device, with Start over and fights | the other's play replaced | 164 | 0 |
| One phone, the wall's word coming mid-visit (Should 1) | its last-played run lost for good | 12 | 1 |

Left out: orders where both devices drew the same stamp above a fast clock (known, accepted Dec 21). On the head, at most 3 of them in a row of 5,000 lost play that way.

## Should

1. **One phone can lose its play when the wall of ice changes the run between two sends of the same stamp.** Already on main.
   - Code: `server-save.ts:284-285`, with `followed` (`:363`), which changes the run and keeps its stamp.
   - Scenario: the account has broken the wall, but this phone's run doesn't have it down yet (broken on another device, or the run started over since).
     1. A checkpoint lands and its answer is lost.
     2. The wall's word reaches the maze (`App.tsx:640`), so the run now has `wallDown`, under the same stamp.
     3. The phone locks before your next move, so that stamp goes up again. The server holds it with other text and answers "not saved".
     4. The app reads that as another device's copy stamped alike: the visit goes silent, and the record forgets the stamp.
     5. The next visit takes the server's copy as another device's, and everything played since step 1 is gone.
   - My fixed test of it fails on main and on the head: a run of three plays comes back as one.
   - Fix, before `stale = true`: `if (known && held === s.savedAt && base.includes(held)) { writeKept(p, { ...now, base: held, sent: now.sent.filter((x) => x > held) }); return true; }`
     (`base` holds the stamp only when this device sent it before.) I tried it: the test passes, and the wall row for one phone goes to 0 in 5,000. It can be a follow-up.

## Nits

1. **A second tab opened before the first one's first move can still write an older run over the device's.** Already on main (92 → 5 in 5,000).
   - Code: `DungeonTokens.tsx:466` and `server-save.ts:349`. The tab opened with no run (`mine` false), so it takes any copy, even this device's own older one. The
     record's stamp drops back too, so the first tab's leave sends nothing (`toSend`, `:256`). If you close the first tab without another move, its play since that copy is gone.
   - Fix (not tried): when the copy is this device's own (`itsOwn`) and the record's `t` is above it, load the device's run and leave the record as it is.
2. **New: in an older tab, the move that is refused can walk straight into a fight, and that fight counts for nothing.** From reading the code; I didn't play it.
   - Code: `DungeonTokens.tsx:197`. `changed` answers false, the line shows, and the meeting goes on. The run with that fight isn't on the device, so back from it `settleResult`
     finds no fight waiting and drops the result. It needs two tabs and another device.
   - Fix: when `changed` answers false on a move that meets a minion, stay idle with the line showing.
3. **New, during a deploy only: a tab still on the old app drops `took` from the record** (main's `stampDevice` writes four fields). A new app's tab that took a copy is then
   refused at its next move, though its run is the newer one, and a reload loses that move. My fixed test shows it. Before launch only Eric can meet it: no fix needed.
4. **The random-order test can't see the Should or Nit 1.** `dungeon-save.test.ts:1168` resets what must be kept to whatever a tab takes, and no order follows the wall.
   Fix: drop that line when there's no other device, and add `followed` as a step. The PR body's "0 / 0" for two tabs is right only by the test's own measure.

## The brief's questions

1. **`took`:** a record from before this PR is kept, written and saved. A taken run then Start over, and a fight's return, held in 5,000 orders each. Two accounts
   on one phone never saw or saved each other's run; one's unsent play is still written over by the other's, as on main (194 against 207). With no storage a
   reload still loses the run, as on main (18 silent visits against 74). With `took` ignored, 105 orders in 5,000 replace the other device's play again, and 4 of the PR's tests fail.
2. **`changed()`:** a tab alone on its device was never refused, with or without another device.
3. **The small fixes hold.** A refusal by this device's own later save: without that line, 3 of the PR's tests fail. Start over: yes, a failed write now leaves the old run, which then comes back
   over the new one (my test passes on main and fails here). It needs a full storage to refuse a run about as long as the one it replaces, so I wouldn't change it.
   The wall: it no longer writes over another tab's run.
4. **The numbers:** 4 + 64 = 68 bound values, under D1's 100. The biggest body is about 9.2 KB of 16. A new app on the old server gets 400 past 8 copies, loses nothing, and saves
   once the server is new (tested). An old app sends at most 5. The run is kept with 59 offline checkpoints after a landed save, and lost with 61.
5. **`pagehide`:** `persisted` goes as hidden, and the cleanup's plain `leave()` still counts as left. A browser's own Back is still untested here (the e2e sends the event itself).
6. **The PR's random-order test** uses the real sender on every tab. With main's sender behind the new `changed` name, 3 of its 4 rows and 5 of the 6 new unit cases fail, for the right
   reasons. The sixth is new here, as the PR body says.

Also run on the head: 14 dungeon and Snowman unit test files (288 pass). CI on abf34150: `check` is green (typecheck and unit tests); the 15 e2e shards were
still running when I wrote this, so read them before merging.
