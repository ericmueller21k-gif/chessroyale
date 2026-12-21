# Final delta review: #1522's round 2 fixes (dungeon save), Dec 21

A fresh read-only pass in the full lane (xhigh). It covers `git diff 35b05903..origin/claude/dungeon-save` (head 6f0ea458, 15 files), against
notes/delta-review-dungeon-save.md, the PR body's "Review fixes, round 2" and docs/decisions/2026-12-21-dungeon-save-review-fixes-2.md.

What I ran, in a scratch worktree at the head (all deleted after):
- The app and server save tests: 43 pass (28 app, 15 server).
- The new S1 test with `followed` reverted to a plain `saveRun`: it fails as it should (`['keep', [], true]`).
- Four scratch probes with the PR's own `cloud()`/`visit()` harness (results below).

Nothing was pushed to the PR's branch.

**Summary: 0 Blockers, 0 Shoulds, 4 Nits.** Both Shoulds are closed, and nits 1 to 4 are done. Nothing new can land a run in the wrong
account. Nothing new can lose a run outright, and nothing stalls the maze. The nits are small edges around the new hold and the
one-send queue, plus one thing to tell Eric. None blocks the merge.

## What holds

1. **Should 1 is closed.** The wall follow now writes only when `yours(p, me)` holds at write time (`server-save.ts:308-310`). I checked
   every other path that writes the device's run:
   - `setRun` (`DungeonTokens.tsx:190-196`) writes the run and then stamps it as `me`. Its run is always this player's own: their run, or
     the new run that `mine === false` starts. That covers moves, a fight's result, Start over (`:931-944`, `clearRun`, then `setRun`) and
     the wall's break.
   - `took` (`:453-454`) writes the account's own server copy with a record of `me`.
   - The leave and checkpoint sends go through `stamped`, which needs `k.user === me`.
   - Nothing else calls `saveRun`; I grepped the app.

   The old probe, run against the new code, keeps Ben's run:
   - **Cara offline:** this is the PR's test, and it fails without the fix.
   - **Cara online, no copy of her own, the wall followed, no play:** Ben's visit says "keep" with four beaten and the wall up, and his next
     save keeps all four on the server.
   - **Cara plays on the tablet:** Ben's visit says "take" and gets his deep copy back. The server still holds his four beaten.
2. **Should 2 is closed.** Back from a fight, the result waits while `asking` is true (`:393-395`). It's settled once, by whichever comes
   first:
   - the wait running out (`:432-435`);
   - an answer of "keep" or "none" (`:440`);
   - a copy that fails `runFrom` (`:447`).

   I checked the cases the brief asked about:
   - **Take, then settle:** a take sets `seenResult` to the result's `n` (`:449`), so neither the cleared timer nor the layout effect can
     settle it afterward.
   - **An answer after the wait:** the result is settled once, at the wait. The take is then refused because the visit has played, and the
     line says so. Nothing is applied twice.
   - **The first-render closure that the timer and the answer call:** it reads the result through `resultRef`. Its `P` is already the whole
     place when the fight was the last stretch's guard (`winning`), so nothing it uses goes stale.
   - **The e2e test:** it plays a real fight and a resign against a copy saved meanwhile, so it exercises the real path.
   - **The new line:** it's in the line's own slot, with no new element. The e2e test checks its `y` and its height.
3. **Nit 1 is done.** One request is on its way at a time. A leave behind a send waits for that send's answer and then goes with
   `keepalive`, and it's marked as sent before it goes, so pagehide plus unmount send it once. An answer never lowers `base`.

   Probe: a checkpoint lands but its answer is lost, and the leave then re-sends the same stamp. The server answers `saved: true`, because
   `dungeon.ts:225` compares what it holds with what was sent. So the visit doesn't go stale, the record's `base` moves up, and the next
   visit keeps the later play. The nit 2 rename therefore never fires on this device's own copy, only on another device's copy under the
   same stamp.
4. **Nit 2 is done.** `freshStamp` only rises (`floor + 1 + random(0..999)`). The rename on a refusal applies only when the server holds
   different content under one of this device's stamps.
5. **Nit 3 is done.** Every e2e seed now writes a record through `keepMazeRun` (`e2e/helpers.ts:911`), and that doesn't hide a real path
   for players. A player's run always gets a record when it's written (`setRun` stamps, and `took` writes one). The only real runs with no
   record are the admins' runs kept before this PR (see Nit 3 below) and a record write that failed with storage full. Detail: with no
   server copy, the seed's record `{t: 1, base: 1}` turns into `base: null` on arrival, so the seed goes up as the page leaves (`savedAt: 1`).
   That's harmless in tests, but the helper's comment ("goes up only once it changes") is true only with `onServer`.
6. **Nit 4 is done.** Both Start over buttons are disabled while `asking`. `.dt-btn:disabled` greys the bar's button, and `.dt-go:disabled`
   already existed for the end card's. A waiting fight's restart is gated on `!asking` (`:269-271`). The cover has `pointer-events: auto`,
   so Back can't be tapped during the hold, and the result can't be dropped that way.

## Nits

1. **A reload during the hold loses the fight's result.**
   - Code: `DungeonTokens.tsx:393-395` and `App.tsx:608, 650`. `dungeonResult` lives only in App's state.
   - In round 1, the result was written to the device before the first paint. Now it waits for the GET under a fully black cover, for at
     most 4 s, and a reload or an app kill in that time loses it. The run is intact, but its fight waits again and restarts after the next
     answer, so a won fight has to be won again.
   - Santa is the worst case. His crate is already granted on the server, but a second meeting can hit the daily limit, so the run can't
     end until the next day.
   - The window is only as long as the GET, which is short on a good network. On a slow one, a black screen of several seconds is exactly
     what makes someone reload. This extends a window that was already there (between the battle's end and the maze opening); it isn't a
     new kind of loss.
   - Fix (the director's call): keep the pending result in `sessionStorage` from `backToDungeon` until the maze settles or drops it. Clear
     it where App already clears the result (`onLeave`, `enterDungeon`) and also when a fight starts (`onFight`). Otherwise an old result
     could settle the next fight after a reload mid-fight.
2. **A send whose answer never comes holds back every later send, the leave included.**
   - Code: `server-save.ts:98-104`, `:115-132`; the fetch at `:237` has no timeout.
   - Probe: a checkpoint that hangs, then a leave. Only the checkpoint was ever sent.
   - Before round 2, the leave skipped the queue. Now a stalled connection (a half-open socket on a phone that changed networks) means
     nothing more goes up that visit, without a word. The device keeps its run, so the next visit sends it. But if another device plays
     meanwhile, this visit's tail is taken over.
   - The same thing happens when the page dies within one checkpoint's round trip: the queued leave never goes, and the checkpoint's own
     request may be cancelled.
   - Rare. Fix: give non-leave sends `signal: AbortSignal.timeout(…)` (about 10 s), so the queue always moves.
3. **Tell Eric: on the first visit after this deploys, every admin's current maze run starts over.**
   - Code: `yours`, `server-save.ts:177-181`.
   - Runs kept before the records have no record, so they're no longer yours. No server copy exists yet because saving is new in this PR,
     so the maze opens to a new run, and the first move writes over the old one.
   - This is the intended result of the no-record rule. But Eric is probably partway through a playtest run, and the PR body doesn't say
     this will happen.
   - Fix: one line in the PR body or the merge note, for example: "Your current run in the maze starts over once: runs kept before this
     change aren't tied to an account."
4. **The "saved on another device" line goes away at the first tap.**
   - Code: `DungeonTokens.tsx:443` sets it as the note, and `pick` (`:823`) and `popUp` (`:242`) clear the note.
   - In the case it's there for (the answer came after the wait, and you've played), it goes as soon as you tap a token. Nothing then says
     this visit isn't being saved, and the next visit replaces the play with the other device's copy.
   - Rare: it needs a GET slower than 4 s and another device's save.
   - Fix: keep it as the line's standing words for the rest of the visit (a `savedElsewhere` flag that `line` reads first). That's the same
     slot and the same text, and nothing moves.

Tests: the new unit tests are real two-device flows against the server's own check, and the S1 one fails without its fix. The fight-return
e2e test covers the take. Nothing covers a reload during the hold (Nit 1). If that's fixed, add a check to `dungeon-save.spec.ts`: reload
under the cover with the GET held, and the result is still settled.
