# Delta review: #1599, the dungeon save's last nits (Dec 21)

A fresh read-only pass (Opus, xhigh) over `git diff 439de2f8..a1c79761` (10 files), against notes/delta2-review-dungeon-save.md (nits 1, 2
and 4) and notes/briefs/dungeon-save-nits.md. Nothing was pushed to the PR's branch.

**Summary: 0 Blockers, 1 Should, 4 Nits.** The kept result and the standing line do what they set out to do. The Should is a new way for
the 10 s limit to put an old run over another device's newer one. It's rare, but it loses a run, main doesn't do it for a stalled
checkpoint, and a small fix closes it.

What I ran, in scratch trees at the head (removed after):
- The dungeon's three unit test files (86 pass) and the typecheck (clean). CI on a1c79761 is green, the full suite included.
- "Fails before", with main's sources under the PR's tests: the unit test fails (no time limit); the line's test fails (it reads "Tap a
  token to see where that piece can go." after the tap); the reload test fails.
- Three probes with the PR's own `cloud()`/`visit()` harness, and two in the browser (phone).

## Should

1. **A leave queued behind a stalled checkpoint can replace another device's newer run.**
   - Code: `server-save.ts:233-237` (the sender reads `base` from the device's record as it sends) and `:246` (the limit). "One request at a
     time" holds within one opening of the maze. Each opening makes its own sender, and the old one lives on after you leave.
   - Scenario (probe A):
     1. The phone's checkpoint stalls. The computer meanwhile saves four beaten.
     2. On the phone you move once more and leave, so the leave waits behind the checkpoint.
     3. You go back in within the 10 s. The phone takes the computer's copy, and its record now says it grew from that copy.
     4. The limit runs out and the old leave goes. It reads the new record, so it names the computer's copy as its base, and the server
        accepts it.
   - Result: the server holds the phone's old run (one beaten). If the phone then leaves without a move, the computer's next visit takes
     that run, and its four beaten are gone. This is the case S1 of #1522 was about.
   - On main the stalled checkpoint never ends, so the old leave never goes, and the same probe keeps the four beaten. Main does have a
     narrower form: the same loss when the checkpoint fails with a network error at that moment (I ran that too).
   - Fix: each sender remembers the copy it last agreed on (`agreed`: set in `arrive`, in `took` and as a save lands) and sends nothing once
     the record's `base` is no longer that copy. The run is then the later visit's to send. I tried it in a scratch tree, about 8 lines
     in `server-save.ts`: probe A keeps the four beaten, and all 29 tests in `dungeon-save.test.ts` still pass. Add probe A as the test.

## Nits

1. **A leave sent because the page was only hidden still has no limit, so it can hold back the rest of the visit.**
   - Code: `server-save.ts:246`; `DungeonTokens.tsx`, `hidden` (`visibilitychange`) calls the same `leave`.
   - Probe B: a leave hangs as the page is hidden, then you come back, play, reach a checkpoint and leave. One request was ever sent. Main
     does the same, so this isn't new. But putting the phone away is when it's most likely to change networks, and the comment at `:75-76`
     says the queue "always moves".
   - Fix: give leaves the limit too, or only those from `hidden`. As the page closes, its timer should go with it and the `keepalive`
     request go on; I haven't checked that in a browser.
2. **A kept result isn't tied to its fight.**
   - Code: `kept-result.ts` and `settleResult` (`DungeonTokens.tsx:402-431`): it settles whatever fight waits. The file's comment says it "only
     ever settles the fight it's for".
   - Browser probe: a win kept from Jingle's fight, with the run waiting on Tinsel. As the page loads, Tinsel is beaten.
   - How it could happen: the app is killed under the cover, you play on in another tab, and the browser later restores the first tab with
     its sessionStorage. That's rare, and it can't win a prize (see "What holds").
   - Fix: put the minion's id in the result (`ask.minion.id` in `onFight`) and drop a result whose id isn't the waiting fight's.
3. **How Santa was fought is lost when the page going away settles the result.**
   - The PR body says that's what a reload often does. The kept entry goes then, `santaFought` with it, so the reloaded end card falls back
     to `{ refereed: false, had: null }`. It then says "The Claus Crate is yours" where it would have said "You won". If the win is still
     being saved, it says "Our server couldn't referee this match … Beat him again to win it", which is false.
   - Read from the code, not run. Any reload on the end card does this on main too.
   - Fix: keep `fought` under its own key until the next fight starts or Start over.
4. **The standing line hides one-off reasons for the rest of the visit.**
   - Code: `DungeonTokens.tsx:993`. With `elsewhere` set, you never see why Santa turned you down (`:390`), why the wall didn't break (`:364`), or
     that you ran out of tokens and the run started over (`:317`).
   - Fix: `note ?? (elsewhere ? SAVED_ELSEWHERE : …)`, with the note cleared as `elsewhere` is set. The reason shows until the next tap, and
     then the standing line is back.

Not this PR, for the director to weigh: the result is kept from "Back to the dungeon" on. A reload or a killed app on the fight's result
screen, which can stay up for minutes, still loses it, as on main. Keeping it as the match ends would cover that.

## What holds

1. **The kept result is applied once, in every order I traced.**
   - The page going away settles it: dropping it and writing the run happen in one synchronous step, so the next page finds neither the
     result nor a waiting fight.
   - The reload takes it: settled once, and a second reload changes nothing (run in the browser).
   - Leaving, entering from the town, a fight starting and a taken copy each drop it.
   - Two tabs: each has its own sessionStorage, and the run is read again as the maze opens. The tab that comes second finds no fight
     waiting and drops its result. A tab copied under the cover does the same. Nit 2 is the exception.
2. **It can't win a prize.** Santa's crate, his daily limit, the wall and the golden present are all decided by the server from its own
   matches and tables. No server code outside saving, downloading and deleting reads the run.
3. **It can't strand a run.** A damaged entry reads as none, and the fight starts again as before. A result with no match ("Nothing was
   lost.") puts you back with your token after a reload too.
4. **Within one visit the saves stay in order.** The leave goes after the given-up checkpoint and names it in its base. When the given-up
   checkpoint lands late, after the leave, the server refuses it (probe C), and the next visit keeps the run.
5. **The line stands for the visit.** It uses the same slot and text, and it goes when the maze opens again, which asks the server again.
6. **The tests are real.** On main the PR's reload test stops first at its own check of the planted storage key. So I also ran it without
   the storage checks: on main the fight is played again ("Jingle spotted you!"), and on the head it passes.
