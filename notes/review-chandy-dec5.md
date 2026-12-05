# Review: #1253, Chandy after Eric's Dec 5 playtest (boss lane, one pass)

Reviewer: fresh helper, read-only, Dec 5. Branch `claude/chandy-dec5` at `b59bd058`. Brief: `notes/briefs/review-chandy-dec5.md`.

## Verdict

**Mergeable once CI is green; one docs fix belongs in this PR or a quick follow-up.** The rule change is correct and complete in
the one place the locks live (`packages/chess/src/bosses/chandy.ts`, shared by solo and the server through the runner; the server has
no copy). The lines, the in-place lock-on, the staged rifle in every loop and the phone cast all do what Eric asked, and the stills
show it at every key size. The shared `showing` fix changes no other boss. The cast's new `then` does reach two other bosses (Moo and
Birdie, only while powered up), and that is the same fix applied to them, so it should be mentioned in the PR body. The one real gap
is the internal Handbook: it still says he locks every turn and that the Lock-on Shot locks its victim, with nothing about stopping
once the rifle is whole.

## What I ran

- `npx vitest run packages/chess/test/chandy.test.ts packages/chess/test/boss-kit.test.ts`: 2 files, **121 passed**.
- `packages/app`: `test/chandy-wired.test.ts` (18) and `test/stranger.test.ts` (20): **38 passed** (the Stranger's line-uniqueness
  check included, so "Weapons free." clashes with nobody).
- Two throwaway probes, deleted afterwards (nothing committed):
  - Every kit with a powered or staged idle, side and bar: which loops have no drawing. Only Chandy's (`thinking`, `smug`, `victory`,
    side and bar). Moo (`powerIdle`) and Birdie (`p_idle`) draw every loop.
  - Chandy's `point` at stages 0 to 5 exists in both CHANDY and CHANDY_BAR with the same `lock` cue (120 ms). Both frames are 174 × 126,
    foot [58, 120]; barScale 1.19.
- e2e: not run here. CI on the PR head was mid-run (13 shards, unit in progress; chess 1/2 green) when I checked.

## Checked, no finding

- **Rule: no lock, no hunt, no steer once whole.** `upgraded` clears `locks` on the fifth upgrade. `passive` hunts only while
  `!rifleWhole`. `everyTurn` locks no Lock-on Shot victim once whole. `steer` returns null. `upgraded` is already capped at
  `upgradesMax`, so a whole rifle's shot or capture can't add a sixth stage. `afterHisMove`'s `hit` can't fire once whole because
  there are no locks. `firstLock` only runs before `taught`, and he is always taught by the time he is whole (upgrades 1 and 2 are the
  teaching captures). The meter goes on, and the Lock-on Shot still aims and fires (the third new test).
- **Server and solo agree.** Both run the same `CHANDY` rules and `chandyBattle` through the runner. `packages/server/src/bosses/chandy.ts`
  only times Dodge.
- **Lines.** Every meter move, the aim and the shot now use `shotLine` (`CHANDY_SHOT_LINES`, picked from the moment key, so it is the
  same on every screen). `power` is left to the `upgrade` moment alone, which only fires on a real upgrade (the fifth included, which is
  correct). `lockOn` (`powerHit`: "Locked.", "Got you marked.") can't fire once whole. Nothing else reads `lines.power` for Chandy
  (Pig's `lineOf` is Pig's). Chandy has no voice sound keyed by line text, so the new lines need no `lineSounds` entry.
- **Lock-on pose.** `lockMoment` is `pm-stay` with his `point` in place (`InPlace`), timed so the `lock` cue lands at `POINT_AT`, the
  crosshair's time (`Chandy.tsx` line 104). In `sheet-lock-on.png`, every phone and the portrait tablet point from the bar, and the
  computer layouts point from beside the board.
- **Rifle stage in every pose.** `showing` falls back to `kit.loops.idle` (the staged or powered idle) when a loop has no drawing. The
  new chandy-wired test covers every beat × loop × stage, side and bar. **Other bosses:** none change. A kit with neither `powered` nor
  `stageOf` has no `loops.idle`, so its fallback stays `"idle"`, and the powered kits (Moo, Birdie) have a drawing for every loop.
- **Phone cast placement** (`sheet-meter-cast.png`, `phone-meter-cast.png`, the 430 cell cropped). He is drawn whole at his bar's size
  on the side away from the targets, mirrored to face them (390: right side, facing left at a3). Above the board his head overlaps only
  the bar's bottom edge: never the name or level, and the rifle stays under the speech bubble (closest at 430, a few px below a
  two-line bubble). The bar's own figure is hidden while he casts, so he never shows twice.

## Findings

### 1. Medium (docs that must match the code): the internal Handbook still describes locks after the rifle is whole

- **Where:** `packages/app/internal/faq-content.ts`, Chandy's block (`chandy:`, about line 1017), and so `docs/internal/handbook.md`.
  The Lock-on bullet says "at the end of his turns he locks your most capturable piece ... and he leans toward taking locked pieces",
  and the Lock-on Shot says "he ... locks the piece his round will most likely hit too". Neither says this stops at
  `upgradesMax`. (The players' Handbook has no Chandy block while he is admins-first, so only the internal one is wrong.)
- **Fix:** add one sentence to the Lock-on bullet, e.g. "Once his rifle is whole (all ${num(c.upgradesMax)} upgrades), his locks end
  and he locks nothing more: no crosshairs, and he stops hunting." In the Lock-on Shot text, make the victim's lock conditional ("and,
  until his rifle is whole, locks the piece ..."). Then run `npm run handbook:internal`. Light-lane work, in this PR or a follow-up.

### 2. Low (PR body): the cast's new `then` also changes Moo and Birdie on a phone while they're powered up

- **Where:** `BossPowers.tsx` `cast`: `then` is now `kit.loops.idle` when it has a drawing. `kit` there is `liveKit(...)`, so for Moo
  during the Full Moon it is `powerIdle`, and for armored Birdie `p_idle`. Before, the phone caster ended its cast in the plain `idle`.
- **Effect:** at the end of a phone cast, a powered boss now rests in its powered idle instead of flashing back to plain for the rest of
  the moment. This is the same bug Eric reported for Chandy, fixed for them too, so it's an improvement. It is still a change to other
  bosses, which the brief asked about, and the PR body only says "a phone's cast also ends in that idle".
- **Fix:** add to the PR body's player-visible list: "On a phone, Moo (Full Moon) and armored Birdie also stay powered up at the end of
  a cast." No code change. If the director wants eyes on it, a Moo Full Moon cast through `frames:boss` on a phone.

### 3. Nit: `steer`'s `rifleWhole(c)` reads the default settings

- **Where:** `chandy.ts` `chandyBattle.steer`: `rifleWhole(c)` rather than `rifleWhole(c, b.settings...)`. `passive` and `everyTurn`
  pass `t.s.chandy`.
- **Effect:** none today. `upgradesMax` is a constant with no override, and once whole `locks` is already `[]`, so `!hunting.length`
  returns null first. It's a belt on braces. Leave it, or pass the battle's settings if one is handy. No action needed.

### 4. Nit (no action): a battle already in progress when this deploys

- A Chandy already whole, with live locks saved from the old code, keeps those crosshairs until they run out (`upgraded` clears them
  only on the fifth upgrade). `steer` ignores them, and they can't upgrade anything. Pre-launch with no stored live battles across a
  deploy, so nothing to do.

### Observation for job G (not a finding)

- With `castFit`, a 207 × 150 px figure covers his own back-rank pieces in that corner (a8/b8 or g8/h8 and the 7th rank's edge) for the
  cast's ~2 to 3 s. That's the cost of drawing him whole at his bar's size over the board's top, and it is what Eric asked for. When
  job G turns `castFit` on for every boss, it's worth a look at the widest figures on the 360 phone, where the board is
  smallest.
- `casterSide` averages the targets' x positions. A full-rank beam averages to exactly 400 and so goes left, which is arbitrary but
  stable. Fine.
