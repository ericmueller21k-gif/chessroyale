# Third delta review: #1599, fix round 2 (Dec 21)

A fresh read-only pass (Opus, xhigh) over `git diff 50a934b0..4140cef7` (4 files), against notes/delta2-review-dungeon-save-nits.md.
Nothing was pushed to the PR's branch.

**Summary: 0 Blockers, 1 Should (not new, the same on main: a follow-up), 2 Nits.** Round 2 does what it says. The second review's Should and
nit 1 are closed, and with one tab on each device, another device's play was never lost. Nothing here needs to hold the merge.

What I ran, in scratch trees (removed after):
- On the head: the dungeon's 12 unit test files (245 pass) and the typecheck (clean). CI on 4140cef7 is green.
- The head's `dungeon-save.test.ts` over 50a934b0's sources: 6 fail, each for the right reason (the new `weigh` line, two tabs, back in once
  offline, the crossed answer twice, the random orders). All 40 pass on the head.
- My own check of random orders, written apart from the PR's: the real sender on both devices (the PR's second device is a stand-in), the
  server's own `saveDungeonRun`, page hidden, page closed, offline spells, lost answers, and a second tab.

| Orders (4,500 a row for each version) | main | 50a934b0 | head |
|---|---|---|---|
| One tab, the phone alone: its own play lost for good | 89 | 79 | 0 |
| The same, with hiding and offline spells: its own play lost (Should 1) | 64 | 65 | 32 |
| One tab, the phone alone: the visit you're in went silent | 53 | 86 | 0 |
| Two tabs, no other device: the visit you're in went silent (Nit 1) | 119 | 284 | 46 |
| One tab on each of two devices, with hiding and offline: the other's play lost | 1 | 0 | 0 |
| Two tabs and another device: its play lost (the PR's listed follow-up) | 83 | 46 | 76 |

With one tab on each device, the head lost none of the other device's play in 46,500 orders in all.

## Should

1. **One phone can lose its own offline play: after four failed saves it forgets the one that landed.** Not new: main does the same, and
   this round halves it. It can be its own small PR.
   - Code: `server-save.ts:44` (`SENT_KEPT = 4`) and `:262` (`.slice(-SENT_KEPT)`).
   - Scenario, one tab and no other device:
     1. A save reaches the server but its answer never gets back (the signal drops, or the phone locks as the page hides).
     2. You play on offline in the same visit, with four more checkpoints: presents, pieces picked up, or locking the phone between moves. (A
        fight ends the visit, and a visit begun offline sends nothing.)
     3. Each failed send is added to `sent`, which keeps four, so the stamp the server holds drops out.
     4. Back online, saves are refused without a word. The next visit takes the server's copy for another device's: "We picked up your saved
        run.", and everything since step 1 is gone.
   - Probe: with three offline checkpoints the run is kept. With four, a run of five comes back as one.
   - Fix, two numbers and no logic: `SENT_KEPT = 60`, and the server's `DUNGEON_LIMITS.base` 8 → 64 (`packages/server/src/dungeon.ts:87`). The save
     then binds at most 68 values, under D1's 100, and 64 stamps are under 1 KB of the 16 KB body.
   - I tried it with Nit 1's line: the phone's own losses go from 44 to 0 in 5,000 fresh orders, another device's stay at 0 with one tab each,
     and all of `dungeon-save.test.ts` and the server's `dungeon.test.ts` pass. Add the scenario as a test, with four offline checkpoints.

## Nits

1. **With two tabs, the one you're in can still go silent when their saves cross.** Better than main (46 against 119), and the run stays safe
   on the device and goes up on the next visit there.
   - Code: `server-save.ts:260`. A run that waited behind a slow save goes with its old stamp. If the other tab has saved since, the server
     refuses it, because stamps only rise, and `:277` silences the tab for the visit.
   - Scenario: tab 1's save is slow, you switch to tab 2 (so tab 1's leave waits), and tab 2 saves. Tab 1's first answer comes, and its old leave
     goes and is refused. Back in tab 1, nothing it plays goes up.
   - Fix, one line after `const base = named(k);`: `if (base.some((t) => t > s.savedAt)) return false;`. That run can't go in, so it's skipped, and the
     next checkpoint saves. It fixes this scenario. A rarer kind, where both saves are already on their way, remains (52 → 42 in 5,000 orders).
2. **A page the browser brings back (Back or Forward) counts as left, though you're in it.** New in round 1, and round 2 keeps it.
   - Code: `DungeonTokens.tsx:472` and `:476`. `pagehide` calls `save.leave(run)`, which sets `left` (`server-save.ts:302`), and nothing clears it.
   - Result: if another tab saves, the restored page goes silent, as in the second review's Should. My test of it fails on 50a934b0 and on the
     head, and passes on main. With one tab alone I saw it only through Should 1 (none in 5,000 orders with that fixed). I haven't seen a browser restore this page, only the calls it would make.
   - Fix, one line: pass the event's `persisted` as `hidden`, since it means the same thing ("the page may be shown again"):
     `const leave = (e?: PageTransitionEvent) => save.leave(runRef.current, !!e?.persisted);`, with the cleanup still calling `leave()`.

## What holds

1. **The Should is closed.** Only a visit you've left is held to `grew`. A leave that goes at once is sent before `left` is set, and one that
   waits is checked. Both of the second review's scenarios save again, leaving too.
2. **Nit 1 is closed.** The server only takes a stamp above the one it holds, and `base` is always a copy the server held, so a lower answer
   really is out of date. The record stays as it is, for an empty answer too, so the next save still names the right copy.
3. **An old visit's leave still can't replace another device's run.** A later visit that takes a copy leaves the record naming only that copy,
   which the old visit never knew.
4. **The two-tab follow-up in the PR body is stated fairly:** "as on main" is right (76 against 83). Round 1 had cut it to 46 as a side effect,
   and never closed it.
5. **The notes match the code,** except "The visit you're in always sends" (the area page and the decision note), which Nits 1 and 2 qualify.
   The decision note is 223 words. No existing check was changed or removed in this round.
