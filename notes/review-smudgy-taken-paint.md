# Review: PR #1433, board effects' late cues and Smudgy's turn hold (boss lane's one pass, read-only)

Branch `claude/smudgy-taken-paint` at 36c1e78a. I reviewed the PR's own commits (63457a0a, c079b94e, 36c1e78a). The merged #1432 is out of
scope. I ran nothing: no fuzzing, sims or tests.

**Verdict: no High findings; mergeable.** There are two Mediums, both cosmetic and neither a blocker, plus a few Lows and nits.
The solo and online holds agree. The hold-sum test is right, and no other boss's hold changes.

## Medium

**M1. `whole` accepts up to 1000 ms of lateness, but the moment and the hold leave the drip only about 400 to 580 ms.**
`packages/app/src/components/BossEffect.tsx:335` (window = `LATE_CUE_MS`, 1000); `packages/chess/src/bosses/smudgy.ts:77`
(`dripAt 150, dripMs 470, total 1200`).
- The drip ends at moment.at + 150 + lateness + 470. The moment lasts 1200 ms (`POWER_FX.rookTaken`), and the hold
  (`smudgyTurnMs`) is also 1200 ms.
- The hold counts from his thinking's start (solo `turnThinkMs`, server `thinkMinAt`). The moment counts from this device's first
  render of it (`Smudgy.tsx:150`, `takenSeen`). The PR measured that render 94 to 142 ms after the hold starts, so the hold ends about
  100 ms before the moment's nominal end. Online, the server's hold also starts a one-way latency before the device sees the moment.
- Failure case: the PR's own measured worst case, the drip first drawn 541 ms late, ends 1161 ms into the moment. The hold ends at
  about 1060 to 1100 ms, so his move can land mid-drip, and anything later than about 480 ms gets cut. The e2e check still passes,
  because it needs only one drip frame from 0 to 5 in `data-shown`, not the whole drip.
- Fix: cap `whole`'s lateness at the owner's slack (for example `whole: <maxLateMs>`, about 400 here), or lengthen `rookTaken.total`
  and the hold with it. Do not use the global `LATE_CUE_MS`.

**M2. A cue passed over in the same run has no lateness cap, so a tab back from the background plays the run's remaining cues
seconds or minutes late.**
`BossEffect.tsx:376` → `framesSince` branches 1 and 2 (`:220-221`). Only branch 3, the first drawing, filters by `LATE_CUE_MS`.
- Failure case: an item is in its one-shot start (a fire tile's catch, Hollow's forming, the pie) when the tab is hidden. rAF stops.
  When the tab returns after N seconds, `prev.tag === s.tag` (a one-shot that holds its last frame keeps its tag forever), or start →
  loop takes branch 2. Every cue left in that one-shot then plays N seconds late on return.
- `heard` keeps it to one play per sound name per frame. Different sounds, from different effects or two cues in one animation,
  still stack in a single burst, with their haptics.
- `SpriteAnim` already behaved this way (Oct). The PR newly extends it to every boss's board effects.
- Fix: in `framesSince`, skip passed frames whose start is older than `now - LATE_CUE_MS`. That needs the run's `since`, which
  `spriteFrameAt` already has. Doing it in `framesSince` fixes both callers.

## Low

**L1. Allocation per frame.** `BossEffect.tsx:360-366,421`.
- Every frame, `boardFrames` now also allocates a `seen` Map, a `cues` array, the result object and a `run` template string per item.
  This happens even when nothing changes, for example a board of looping fire tiles or Hollow's dark squares between frame changes.
- The old loop already broke the rule: `want` Map, the `new Set([...a, ...b])` spread and `heard` every frame. The PR adds to that.
- Cheap fix: keep two `seen` Maps per instance and swap and clear them. Create `cues` only on push. Cache `run` on the item or key the
  Map by the item object.
- `data-shown` (`:421`) rebuilds and writes a string of every square on each changed frame in production. That is fine for now; it
  could be skipped unless a test flag is set.

**L2. The turn hold changes timing slightly beyond "waits for the drip".**
- Solo: `solo.ts:1738` no longer subtracts your move's scoring time when `landed > 0`. His reply after a rook taken now comes
  1200 ms from the hold start, not 1200 ms from your move: up to the scoring time later.
- Online: `lobby.ts:2911`. Before this PR there was no floor at all (`undefined`, as soon as the host answered). Now there is 1200 ms.
- Both are intended and they agree with each other. The PR body says "only the 1200 ms floor covered it". That was true of solo only.
  Online had no floor, which was the bigger gap, and this PR fixes it. The PR body should say so.

## Checked, fine

- **Played twice:** no. The module-level `played` covers both the late path and the `whole` re-anchor. Under `whole`, the tag uses the
  new start, and the natural-clock tag is never produced for that item.
- **A cue after its item is gone:** no. Cues come only from `live.current` items.
- **`whole` restarting:** no. `wholeStarts` is module-level and keyed by square, effect, animation and since, so a remount carries on.
  The 50-entry FIFO only ever holds one entry per rook taken.
- **Hidden tab or reduced motion:** no stall. Both holds are timers (`setTimeout`, `thinkMinAt`), never gated on drawing.
- **The hold sum:** `smudgyTurnMs` reads `view`, as solo and the server both hand it. `boss-kit.test.ts`'s "bare" cross-asks would
  catch a wrong input. Only Smudgy emits `rookTaken` (`core/boss.ts:2033`, `smudgy.ts:698`). Its `turn === powers.turn` matches
  `rookTakenMoment`. No other boss's hook changed.

## Nits

- `smudgy.ts:81-84`: `smudgyTurnMs` sits between `SMUDGY_FX` and its JSDoc ("How long each of his moments holds the screen"). That
  comment now sits on top of `smudgyTurnMs`'s own JSDoc, so `SMUDGY_FX` lost its doc. Move `smudgyTurnMs` above that comment.
- `wholeStart` re-anchors even an on-time draw a few ms late (`now > since`). This is harmless, but a threshold of one frame,
  about 20 ms, would keep the tags stable across devices' tests.
