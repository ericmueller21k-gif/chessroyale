# Second delta review: #1599, the fix round (Dec 21)

A fresh read-only pass (Opus, xhigh) over `git diff a1c79761..50a934b0` (12 files), against notes/delta-review-dungeon-save-nits.md and
notes/briefs/dungeon-save-nits-fixes.md. Nothing was pushed to the PR's branch.

**Summary: 0 Blockers, 1 Should, 2 Nits.** The first review's Should is closed: an old visit's leave no longer replaces another device's
newer copy, in any order I tried. The guard that closes it is a little too wide, though: it can also stop the visit you're in from saving.
That's new in this round, and a 4-line change fixes it.

What I ran, in scratch trees (removed after):
- The dungeon's 12 unit test files on the head (240 pass) and the typecheck (clean). CI on 50a934b0: green, 1569 passed, 0 flaky.
- The head's three changed unit test files over a1c79761's sources: 7 fail, all for the right reason. Five are in `dungeon-save.test.ts`
  (the kept result, the Should, "nor once…", the late refusal, the hidden leave), two are the source checks. "The same with no other
  device" passes on both, as it should: it guards against a fix that goes too far.
- The reload test in the browser (phone). On a1c79761, with its one check of the kept `minion` relaxed so it gets that far, it fails at
  the new part: Tinsel's fight never starts, because Jingle's win settled it. On the head it passes.
- A check of random orders over the real sender and the server's own `saveDungeonRun`: moves, checkpoints, hiding, leaving, coming back,
  reloads, another device saving, and requests that land late, lose their answer or run out of time. A save may only replace a copy whose
  play it contains.

| Orders | a1c79761 | head | head + both fixes below |
|---|---|---|---|
| One tab and another device (9,000): another device's play lost | 3 | 0 | 0 |
| The phone alone (9,000): its own play lost for good | 64 | 62 | 0 |

The table's orders leave hiding out, so each version plays the same ones; only the last column's first row is a set with hiding in. A further
15,000 orders on the head with hiding and another device: the other device's play was never lost, and one lost the phone's own (Nit 1).

## Should

1. **The visit you're in can stop saving, with no word, until you leave and come back.** New in this round.
   - Code: `server-save.ts:248` and `:251`. `grew` is filled as the maze opens and by this visit's own sends. If anything else on this
     device then saves, the record names a stamp this visit doesn't know, so `follows` is false for every later checkpoint and for
     leaving. The comment at `:242-243` says "the later visit sends", but here this is the later visit.
   - Scenario A, two tabs (or the installed app and a browser tab that share storage), with no time window:
     1. The maze is open in both. You play in the first, and it saves.
     2. You go on in the second. Nothing it plays goes up, leaving included.
     - Probe: the head sent 1 save and the server held only the first tab's run. a1c79761 sent 3 and held the second tab's.
   - Scenario B, one tab, within the 10 s:
     1. A checkpoint stalls and you leave, so the leave waits.
     2. You come back while offline, move and leave (nothing can go that visit).
     3. You come back online. The old leave then lands, and this visit is silent.
     - Probe: the head's server kept one beaten, where a1c79761's had all three.
   - Result: the run is safe on this device and goes up on the next visit here. If you play on another device first, that one starts from
     the older copy, and your next visit here takes its run, so the silent visit's play is gone.
   - Fix: guard only a visit you've left. A visit still open sends as it did before this round.
     - `let left = false;`
     - `follows`: `… k.user === me && (!left || named(k).every((t) => grew.has(t)))`
     - as it sends: `for (const t of [...base, s.savedAt]) grew.add(t);`
     - in `leave`, after `points.leave(s, hidden)`: `if (!hidden) left = true;` (a leave that goes at once is sent before this is set; one
       that has to wait is guarded)
   - I tried it: both scenarios save again, all of `dungeon-save.test.ts` passes, and another device's play is still never lost in 9,000
     orders. Add scenarios A and B as tests.

## Nits

1. **An answer older than this device's own save puts an older run back.** Not new: `arrive` and the answer's write are the same on main.
   - Code: `server-save.ts:313` (`weigh`) and `:280`.
   - Scenario:
     1. You leave with a save on its way and come straight back in.
     2. The server reads its copy for you before that save lands, but this answer reaches you after the save's own answer.
     3. The record no longer names that older copy, so the maze takes it: "We picked up your saved run.", a few moves back.
     4. If the old leave then lands, `:280` writes it into the record as this run's base, and the visit after that sends the older run over it.
   - Probe: three beaten on the server became one. It needs the two answers to cross, so it's rare.
   - Fix, about 3 lines: the server's stamps only rise, so an answer below the record's `base` (or an empty one when there is a `base`) is out
     of date. `arrive` then keeps this device's run, leaves the record as it is and opens the sender. With it, the phone-alone losses in
     the table go from 62 to 0. It's worth doing with the Should, as it's the same file and the same tests.
2. **A kept result is tied to who the fight was against, not to the fight itself.** `state.ts`, `isWaiting`.
   - A win kept over Jingle would still settle a later run's Jingle fight. That needs a killed tab restored after you started over in
     another one, and it can't win a prize. I'd leave it.

## What holds

1. **The Should is closed for another device's copy.** The old leave goes only while every copy the record names is one its run grew from.
   Taking another device's copy, or a later visit's save, stops it. A leave refused late no longer renames the later visit's run.
2. **A result never settles a different minion's fight.** A pair's fight matches either of the two. A kept entry with no name reads as
   none. The black cover and the last stretch's early opening use the same check, and a result that doesn't match is dropped at once, so
   the waiting fight starts again.
3. **Hidden and closing are told apart.** Hiding sends with `keepalive` and the 10 s limit, and counts as sent only once it landed, so the
   next checkpoint or leave sends again. Sending the same stamp twice is harmless. Closing sends once with `keepalive` and no limit.
   In Chromium, a `keepalive` request with a limit still reached the server whole after its page closed or went elsewhere.
4. **The notes are true:** the area page, the decision note (180 words) and the PR body match the code, except "the later visit sends"
   (the Should). Nits 3 and 4 of the first review are in the PR body as follow-ups.
