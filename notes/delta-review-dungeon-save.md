# Delta review: #1522's review fixes (dungeon save), Dec 21

A fresh read-only pass in the full lane (xhigh). It covers `git diff bca59332..origin/claude/dungeon-save` (head 35b05903, 3 commits, 18 files),
against notes/review-dungeon-save.md, the PR body's "Review fixes" and docs/decisions/2026-12-21-dungeon-save-review-fixes.md. In a scratch
worktree I ran the server and app save tests at the head (40, all pass) and the server's saving tests against bca59332's `dungeon.ts`
(S1 fails as it should). I also ran one scratch probe with the PR's own two-device harness, which confirms Should 1. Everything scratch
was deleted. Nothing was pushed to the PR's branch.

**Summary:** 0 Blockers, 2 Shoulds, 4 Nits. The server's `base` rule closes S1's overwrite: no late, failed or offline GET, second device
or reload lets a device replace a run it never saw. Should 1 is a write path the S2 fix missed. On a shared device, the screen's wall
follow writes another account's new run under the last account's record. That account then keeps it as its own, and its first move
replaces its deep run on the server (probe-confirmed). Should 2: when a device can't take the server's copy because it has already
played, nothing is saved, and every return from a fight counts as played. So a fight-to-fight session never syncs, and the next fresh
visit throws it all away without a word. Both fixes are small.

## What holds

1. **S1's overwrite is closed** (`dungeon.ts:209-221`). The conflict update needs `excluded.saved_at > held AND held IN (base)`, and an
   empty base inserts only where there's no row. I traced each case:
   - **Late GET:** after 4 s the device plays, `weigh` answers "take", `played` blocks it, and `points` never opens, so leaving sends
     nothing.
   - **Failed GET:** "none", and nothing opens.
   - **Offline, then online:** the base no longer matches, so the device takes the server's copy.
   - **Two devices:** the second save names a base the server no longer holds and is refused.
   - **Reload mid-wait:** nothing can change the run while the tokens are greyed.
   - **Leaving beside a checkpoint:** it names the send still on its way, so it lands in either order (server test).

   The server's S1 test fails on bca59332's rule at `dungeon.test.ts:147` (`saved: true`) once its helper is adapted to the old
   signature. Unadapted, it fails on the signature instead (`now` gets `KEPT`, and `saved_at` is NaN).
2. **No permanent stuck state for one account.** `weigh` keeps only when the server holds `t`, `base` or a send of its own, and
   `arrive` then sets `base` to that copy, so the next save names it. A refusal (`stale`) ends at the next visit, which takes the
   server's copy. Stamps rise on one device (`k.t + 1`, `lastStamp + 1`), and `k.t >= base` always holds, so a save's `savedAt` is
   always above its base.
3. **The 4 s wait:** only the tokens' `disabled` changes. No new text and nothing moves. The timer is cleared on the answer and on
   unmount.
4. **S2's record** (`{user, t, base, sent}`):
   - Another account's run, or a guest's, starts a new run (`yours`).
   - `stamped` sends only a run with a record of yours.
   - `arrive` writes the record only for `mine`.
   - `ours()` stops sending once the profile changes.
   - The host opens the maze only once the account is known, with the same gate as the splash.
5. **"Runs kept before the records count as yours"** doesn't reopen S2 on a real shared device today. Players have never been able to
   open the maze (`testSwitchesAllowed`), so only admins' devices hold such runs, and the server's copy is taken over one whenever there
   is one. Nit 3 covers what the rule does to future writes.
6. **Delete account's `hunchess.` sweep** removes only device-wide keys, all the same kind as the `brc.` ones it already removed
   (`brc.theme`, `brc.muted`): bot level, queue switches, the tutorial, quests, events and crates notes, the two test switches, and the
   maze's run, record and `rollTold`. None belongs to another account. That matches `deleteMyAccount`'s own contract ("everything…
   settings included"). The e2e harness's `hunchess.test.spare` is set again by an init script on every page, so specs keep it.
7. **The nits' fixes:**
   - The rate limit is keyed like `trades` and counted only on POST. A 429 doesn't mark the visit stale.
   - The route's guest check matches the quests' (403 `signUp`), and `canSync` agrees with it.
   - "No resend" works: `stamped` is null when `t === base`.
   - The in-memory record works: `readKept` reads the memo first, and a write that succeeds clears it.
   - The new behavior tests drive `dungeonSave` against the real `saveDungeonRun`, which is much better than the old source-text checks.

## Should

### S1. The wall follow writes another account's new run under the last account's record; that account keeps it and replaces its deep run on the server
Code:
- `DungeonTokens.tsx:196-200`: `follow` calls `saveRun(P, r)` with no record.
- `:332`: it runs whenever the account's wall differs from the run's.
- `:164`: a run that isn't yours starts as `newRun`, which has the wall up.
- `server-save.ts:168-172` (`yours`) and `:57` (`weigh`): these read the record, not the run.

Scenario (a shared tablet):
- Ben's deep run is on the server, and his record on the tablet is `{user: ben, t: tB, base: tB}`.
- Cara signs in on the tablet. Her account has broken the wall of ice. She opens the maze, which starts a new run because the tablet's
  run isn't hers.
- The wall follow writes her new run (`wallDown: true`) over Ben's run in storage. Ben's record stays.
- Cara's GET then fails, or she leaves before it answers, so nothing writes a record of hers.
- Ben signs back in: `yours` is true, the screen paints Cara's new run, and `weigh` says "keep" because the server holds `tB`, his base.
- Ben's first move saves `base: [tB]`, the server accepts it, and his deep run is gone on every device. Even with no move, a record with
  `t !== base` (unsent play) sends Cara's run as he leaves.
- From then on the tablet never takes his server copy, because his base keeps matching.

Probe (the PR's own `cloud()`/`visit()` harness, Cara offline, plus a `saveRun(P, wallAs(run, true))` as the follow does):
"ben's visit: keep, beaten shown: [], wallDown: true", then "server now holds beaten: []", where it held four beaten minions.

The same write on a device with no run leaves a run with no record. The "kept before the records" rule then treats it as every
account's. Its content is only a new run, so that case is harmless, but it is the path Nit 3 is about.

Fix (small): write to storage in `follow` only when the device's run is this player's. Keep a ref `own`, true when `mine` at mount and set
by `setRun` (it stamps) and `took`, and use `if (own.current) saveRun(P, r)`. Otherwise update `runRef` and the state only. Add a
two-device test: Cara's follow, then Ben's visit takes or keeps his own deep run.

### S2. A visit that can't take the server's copy, because you've played, saves nothing; a return from a fight always counts as played, so a fight-to-fight session is never saved and is thrown away later, silently
Code:
- `DungeonTokens.tsx:373-399`: a fight's result is settled in a `useLayoutEffect` at mount, through `setRun`, so `played` is true.
- `:412-421`: the GET answers later, "take" is then refused because of `played`, and `points` never opens, so the leave sends nothing.
- The area page says "(only before you've played: else nothing goes up that visit, and the next takes it)". That isn't true when the
  next visit is a return from a fight. The waiting fight's restart (`:257`) doesn't wait for the server either.

Scenario:
- The device's base no longer matches the server's copy. Either another device saved meanwhile (two devices at once, a refused save), or
  this device's first GET took more than 4 s and you moved.
- You play on, from fight to fight. Every return from a fight is a new visit that settles its result before the GET answers, so "take"
  is refused every time, and nothing is ever saved.
- This continues until a visit starts with no fight result: back from town, or a reload. That visit takes the server's copy, and the
  whole session is gone. No line ever says the run isn't being saved.

This is the opposite of S1's failure. The account's deeper copy is safe, but this device's play is lost, and how much is lost has no
bound.

Fix, the director's call:
- **Minimum:** when `arrive` says "take" and the screen can't take, say so on the maze's line. For example, the run was saved on
  another device, and you can leave the maze and come back to pick it up. Wording per docs/rules/writing.md.
- **Fuller:** on a mount with a fight result, wait for the answer (the tokens already wait) before settling. On "take", drop the result
  and take the copy, with that line.

## Nits

1. **Two sends in flight can mark the visit stale, or lower `base`.** Code: `server-save.ts:226-233`.
   - Leaving sends at once beside a checkpoint still on its way. This happens mostly on `visibilitychange`, and the page then comes back
     and play continues.
   - If the leave's newer copy lands first, or before the checkpoint's read, the checkpoint gets `saved: false` for this device's own
     copy. `stale = true` then stops every save for the rest of the visit.
   - If the answers arrive in reverse order, the older one writes `base: t5` after `base: t6`. The next save names `[t5]` and is
     refused, and if you play on, the next visit takes the device's own older copy.
   - Rare: it needs a checkpoint and a hide inside one round trip.
   - Fix: don't set `stale` when the answer's `savedAt` is one of this device's own stamps (`k.t` or `k.sent`), and never lower `base`
     (`if (now.base === null || s.savedAt > now.base)`).
2. **Two devices whose stamps step +1 from the same copy can collide, and `weigh` then keeps a different run as its own.** Code:
   `server-save.ts:182` (`k.t + 1` when the clock is behind the copy's stamp) and `:57` (`s === k.t` means keep).
   - Two devices take copy X stamped by a fast clock, and both change within that window, so both stamp X+1. The first lands. The
     second is refused (`saved: false`), but its record still says `t: X+1`.
   - On its next visit, `weigh` sees `s === k.t` and keeps a run that isn't the server's. Its next save names `[X+1]` and replaces the
     other device's play.
   - Needs two devices at once and a clock minutes fast, so it's rare.
   - Fix: on a refusal where the server holds this same stamp, stamp the record again (`stampDevice`), so the next visit takes the
     server's copy.
3. **"Kept before the records counts as yours" turns any record-less write into a run for every account.** Code:
   `server-save.ts:168-172`.
   - It's harmless today (point 5 above). But S1's follow write on a new device, and a run write that succeeds when the record's write
     fails under a full storage quota (the memo is gone after a reload), both leave a run with no record.
   - With Should 1 fixed, the first case goes. Before the maze opens to players, consider dropping the rule: a run with no record
     isn't yours. An admin's pre-record run would then give way to the server's copy, which it already does whenever the server has
     one.
4. **The wait covers the tokens only.** "Start over" (`DungeonTokens.tsx:906`, both buttons) and a waiting fight's restart (`:257`)
   can act before the server answers. The base still stops any overwrite. But the visit's take is then refused, and the play goes the
   Should 2 way. Grey "Start over" with `asking` too, which needs no new text and moves nothing.

Tests: the S1/S2 flows are real two-device runs against the server's own check. Neither covers the wall follow (Should 1) or a return
from a fight after a refused take (Should 2). Add one flow each.
